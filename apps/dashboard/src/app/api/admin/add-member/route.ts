import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase";
import { requireAdmin } from "@/lib/authz";
import { getDbPool } from "@/lib/db";

export async function POST(req: NextRequest) {
  try {
    const { email: rawEmail, role } = await req.json();

    // 1) Basic input validation
    if (!rawEmail || !role) {
      return NextResponse.json({ error: "email and role are required" }, { status: 400 });
    }
    if (!["admin", "agent", "viewer"].includes(role)) {
      return NextResponse.json({ error: "invalid role" }, { status: 400 });
    }
    const email = String(rawEmail).trim().toLowerCase();

    // 2) Enforce caller is admin for their org (auth via bearer token)
    const supabase = createServerClient();
    const adminCheck = await requireAdmin(req);
    if (adminCheck instanceof NextResponse) return adminCheck;
    const { orgId, userId: callerUserId } = adminCheck;
    
    // Extract caller email using Supabase client (more reliable)
    const { data: { user: callerUser } } = await supabase.auth.getUser();
    // If Supabase client fails, try getting user data directly
    let finalCallerEmail = callerUser?.email?.toLowerCase() || '';
    if (!finalCallerEmail && callerUserId) {
      try {
        const { data: userData } = await supabase.auth.admin.getUserById(callerUserId);
        finalCallerEmail = userData.user?.email?.toLowerCase() || '';
      } catch {
        console.warn('Could not retrieve caller email for self-invite check');
      }
    }

    // 3) Guard: never modify your own membership via this endpoint
    if (finalCallerEmail && email === finalCallerEmail) {
      return NextResponse.json({ error: "Refusing to modify your own membership" }, { status: 400 });
    }

    // 4) Service-role Admin API: find or create the invitee in Auth
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
    
    if (!supabaseUrl || !serviceKey) {
      console.error('Missing Supabase configuration');
      return NextResponse.json({ error: "Server auth not configured" }, { status: 500 });
    }

    // Helper function for Admin API calls
    const adminFetch = async (path: string, init?: RequestInit) => {
      const url = `${supabaseUrl}${path}`;
      console.log(`Admin API call: ${init?.method || 'GET'} ${path}`);
      
      return fetch(url, {
        ...init,
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
          "Content-Type": "application/json",
          ...(init?.headers || {}),
        },
      });
    };

    let targetUserId: string | null = null;
    let userExists = false;

    // Step 4.1: Try to find existing user (exact email match only)
    try {
      const response = await adminFetch(`/auth/v1/admin/users?email=${encodeURIComponent(email)}`);
      if (response.ok) {
        const payload: any = await response.json().catch(() => ({} as any));
        const list: any[] = Array.isArray(payload?.users) ? payload.users : (Array.isArray(payload) ? payload : []);
        const match = list.find((u: any) => String(u?.email || '').toLowerCase() === email);
        if (match?.id) {
          targetUserId = String(match.id);
          userExists = true;
          console.log('Found existing user (exact match):', { targetUserId, foundEmail: String(match.email || '').toLowerCase(), searchEmail: email });
        }
      } else {
        console.warn(`User lookup failed: ${response.status} ${response.statusText}`);
      }
    } catch (error) {
      console.warn('User lookup error:', error);
    }

    // Step 4.2: Create user if not found (set a temporary password so the admin can share it)
    if (!targetUserId) {
      try {
        const tempPassword = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2)
        const createResponse = await adminFetch('/auth/v1/admin/users', {
          method: 'POST',
          body: JSON.stringify({
            email,
            password: tempPassword,
            email_confirm: true,
            user_metadata: { 
              signup_method: 'admin_invite',
              invited_by: finalCallerEmail 
            }
          }),
        });

        if (createResponse.ok) {
          const userData = await createResponse.json();
          targetUserId = userData.id;
          console.log(`Created new user with temp password: ${targetUserId}`);
          // Attach temp password to response later
          (req as any)._tempPassword = tempPassword
        } else {
          const errorText = await createResponse.text();
          console.error(`User creation failed: ${createResponse.status}`, errorText);
          
          // If creation failed due to user already existing (race condition), try lookup again
          if (createResponse.status === 422 || createResponse.status === 409) {
            const retryResponse = await adminFetch(`/auth/v1/admin/users?email=${encodeURIComponent(email)}`);
            if (retryResponse.ok) {
              const retryData = await retryResponse.json();
              const users = retryData.users || [];
              if (users.length > 0) {
                targetUserId = users[0].id;
                userExists = true;
              }
            }
          }
        }
      } catch (error) {
        console.error('User creation error:', error);
      }
    }

    // Step 4.3: If still no user ID, we have a problem
    if (!targetUserId) {
      return NextResponse.json({ 
        error: "Could not create or find user in authentication system" 
      }, { status: 500 });
    }

    // Step 4.4: Block self-invite by user id (authoritative - this is the most important check)
    if (targetUserId === callerUserId) {
      console.warn('[invite] Self-invite blocked', { orgId, callerUserId, inviteEmail: email })
      return NextResponse.json({ error: "You can't invite/modify your own membership here." }, { status: 400 })
    }

    // 5) Upsert org membership via direct SQL (deterministic conflict on (org_id,user_id))
    try {
      const pool = getDbPool();
      if (!pool) {
        return NextResponse.json({ error: 'Database not configured' }, { status: 500 });
      }
      console.log('Upserting membership', { orgId, targetUserId, email, role });
      await pool.query(
        `insert into public.org_user (id, org_id, user_id, email, role, active)
         values (gen_random_uuid(), $1, $2, $3, $4, true)
         on conflict (org_id, user_id)
         do update set email = excluded.email, role = excluded.role, active = true`,
        [orgId, targetUserId, email, role]
      );
    } catch (dbError) {
      console.error('DB upsert error (org_user)', dbError);
      return NextResponse.json({ error: 'Failed to add member' }, { status: 500 });
    }

    // 6) Generate a shareable link for the admin to copy (optional when temp password is set)
    let inviteLink: string | null = null;
    try {
      const linkType = userExists ? 'recovery' : 'invite';
      const linkResponse = await adminFetch('/auth/v1/admin/generate_link', {
        method: 'POST',
        body: JSON.stringify({
          type: linkType,
          email,
          options: {
            redirect_to: process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000/auth/callback'
          }
        })
      });
      if (linkResponse.ok) {
        const linkData = await linkResponse.json().catch(() => ({} as any));
        inviteLink = linkData.action_link || linkData.properties?.action_link || null;
      }
    } catch (emailError) {
      console.warn('Invite/recovery link generation failed (non-fatal):', emailError);
    }

    // 7) Success response
    return NextResponse.json({ 
      ok: true, 
      userId: targetUserId, 
      userExists,
      inviteLink,
      tempPassword: (req as any)._tempPassword || null,
      message: userExists ? 'User added to organization' : 'User created and added to organization'
    });

  } catch (e: any) {
    console.error('Unhandled error in POST /api/org/invite:', e);
    return NextResponse.json({ 
      error: e?.message || "Internal server error" 
    }, { status: 500 });
  }
}
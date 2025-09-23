import { NextRequest, NextResponse } from 'next/server'
import { getDbPool } from '@/lib/db'

export type Role = 'admin' | 'agent' | 'viewer'
export type OrgMembership = { org_id: string; role: Role }

// -----------------------------
// Token helpers
// -----------------------------
export async function getBearerToken(req: NextRequest): Promise<string | null> {
  // Prefer Authorization: Bearer <token>
  const h = req.headers.get('authorization') || req.headers.get('Authorization')
  if (h) {
    const [scheme, token] = h.split(' ')
    if (scheme?.toLowerCase() === 'bearer' && token) return token
  }
  // Fallback: cookie (supabase-js sets sb-access-token). Works on same origin.
  const cookie = req.headers.get('cookie') || ''
  const match = /(?:^|;\s*)sb-access-token=([^;]+)/.exec(cookie)
  if (match?.[1]) return decodeURIComponent(match[1])
  return null
}

function base64urlToJson(b64url: string): any | null {
  try {
    const padded = b64url.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(b64url.length / 4) * 4, '=')
    // Edge-safe decode
    let str: string
    if (typeof atob === 'function') {
      str = decodeURIComponent(escape(atob(padded)))
    } else {
      // Node
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const { Buffer } = require('node:buffer')
      str = Buffer.from(padded, 'base64').toString('utf8')
    }
    return JSON.parse(str)
  } catch {
    return null
  }
}

/**
 * Resolve the *caller’s* user id from a bearer token.
 * NOTE: This should only be used to identify the current session user for authorization,
 *       NOT for looking up an invitee (use Admin API on the server for that).
 */
export async function getUserIdFromToken(token: string): Promise<string | null> {
  const supabaseUrl = process.env.SUPABASE_URL
  const apiKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (supabaseUrl && apiKey) {
    const res = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { apikey: apiKey, Authorization: `Bearer ${token}` },
      cache: 'no-store',
    })
    if (res.ok) {
      const body: any = await res.json().catch(() => null)
      if (body?.id) return String(body.id)
    }
  }
  // Fallback: decode JWT locally (unsigned; only for id extraction)
  const payload = token.split('.')[1]
  const json = payload ? base64urlToJson(payload) : null
  return typeof json?.sub === 'string' ? json.sub : null
}

// -----------------------------
// Membership helpers (server DB, no RLS)
// -----------------------------

/** Get a single membership row (by user + optional org). */
export async function getMembershipForUser(userId: string, orgId?: string): Promise<OrgMembership | null> {
  const pool = getDbPool()
  if (!pool) return null

  if (orgId) {
    const { rows } = await pool.query<{ org_id: string; role: Role }>(
      `select org_id, role
         from public.org_user
        where user_id = $1
          and org_id = $2
          and active is true
        limit 1`,
      [userId, orgId]
    )
    return rows?.[0] ?? null
  }

  // Deterministic fallback selection order if orgId not provided:
  // owner (if you added is_owner), then admin, then agent, then viewer, earliest join first
  const { rows } = await pool.query<{ org_id: string; role: Role }>(
    `select org_id, role
       from public.org_user
      where user_id = $1
        and active is true
      order by
        case role
          when 'admin'  then 0
          when 'agent'  then 1
          else 2
        end,
        created_at
      limit 1`,
    [userId]
  )
  return rows?.[0] ?? null
}

/** Convenience: extract an orgId hint from headers (`x-org-id`). */
function getOrgIdHint(req: NextRequest): string | undefined {
  const h = req.headers.get('x-org-id')
  return h?.trim() || undefined
}

// -----------------------------
// Guards
// -----------------------------

/**
 * Require admin of the given org. If `x-org-id` header is present, it is enforced;
 * otherwise we select a deterministic membership (owner/admin > agent > viewer).
 */
export async function requireAdmin(req: NextRequest): Promise<{ orgId: string; userId: string } | NextResponse> {
  const token = await getBearerToken(req)
  if (!token) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

  const userId = await getUserIdFromToken(token)
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

  const orgIdHint = getOrgIdHint(req)
  const membership = await getMembershipForUser(userId, orgIdHint)
  if (!membership) return NextResponse.json({ error: 'forbidden' }, { status: 403 })

  if (membership.role !== 'admin') return NextResponse.json({ error: 'forbidden' }, { status: 403 })
  return { orgId: membership.org_id, userId }
}

const roleRank: Record<Role, number> = { viewer: 1, agent: 2, admin: 3 }
export function hasAtLeast(userRole: Role, required: Role): boolean {
  return roleRank[userRole] >= roleRank[required]
}

/**
 * Require at least `required` role. Honors `x-org-id` if provided.
 */
export async function requireRole(
  req: NextRequest,
  required: Role
): Promise<{ orgId: string; userId: string; role: Role } | NextResponse> {
  const token = await getBearerToken(req)
  if (!token) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

  const userId = await getUserIdFromToken(token)
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

  const orgIdHint = getOrgIdHint(req)
  const membership = await getMembershipForUser(userId, orgIdHint)
  if (!membership) return NextResponse.json({ error: 'forbidden' }, { status: 403 })

  if (!hasAtLeast(membership.role, required)) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 })
  }

  return { orgId: membership.org_id, userId, role: membership.role }
}

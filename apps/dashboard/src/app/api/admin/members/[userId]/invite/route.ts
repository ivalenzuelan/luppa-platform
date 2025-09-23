import { NextRequest, NextResponse } from 'next/server'
import { requireRole } from '@/lib/authz'

export async function POST(req: NextRequest, { params }: { params: { userId: string } }) {
  const auth = await requireRole(req, 'admin')
  if (auth instanceof NextResponse) return auth

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
  if (!supabaseUrl || !serviceKey) {
    return NextResponse.json({ error: 'server not configured' }, { status: 500 })
  }

  const { email } = await req.json()
  if (!email) return NextResponse.json({ error: 'email required' }, { status: 400 })
  try {
    const r = await fetch(`${supabaseUrl}/auth/v1/admin/generate_link`, {
      method: 'POST',
      headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'recovery', email, options: { redirect_to: process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000/auth/callback' } })
    })
    if (!r.ok) return NextResponse.json({ error: 'failed to generate link' }, { status: 500 })
    const body = await r.json().catch(() => ({} as any))
    const inviteLink = body?.action_link || body?.properties?.action_link || null
    return NextResponse.json({ inviteLink })
  } catch (e) {
    return NextResponse.json({ error: 'failed to generate link' }, { status: 500 })
  }
}



import { NextRequest, NextResponse } from 'next/server'
import { getDbPool } from '@/lib/db'
import { requireAdmin, requireRole } from '@/lib/authz'

// List members for the caller's org
export async function GET(req: NextRequest) {
  const auth = await requireRole(req, 'admin')
  if (auth instanceof NextResponse) return auth
  const { orgId } = auth
  const pool = getDbPool()
  if (!pool) return NextResponse.json({ error: 'db unavailable' }, { status: 500 })
  try {
    const { rows } = await pool.query(
      `select user_id, email, role, active, created_at
         from public.org_user
        where org_id = $1
        order by created_at asc`,
      [orgId]
    )
    return NextResponse.json({ members: rows })
  } catch (e) {
    return NextResponse.json({ error: 'failed to list members' }, { status: 500 })
  }
}

// Update role/active for a member
export async function PATCH(req: NextRequest) {
  const auth = await requireRole(req, 'admin')
  if (auth instanceof NextResponse) return auth
  const { orgId } = auth
  const { userId, role, active } = await req.json()
  if (!userId || (!role && active === undefined)) {
    return NextResponse.json({ error: 'userId and role/active required' }, { status: 400 })
  }
  const pool = getDbPool()
  if (!pool) return NextResponse.json({ error: 'db unavailable' }, { status: 500 })
  try {
    const updates: string[] = []
    const params: any[] = []
    if (role) { updates.push('role = $' + (params.push(role))) }
    if (active !== undefined) { updates.push('active = $' + (params.push(!!active))) }
    params.push(orgId, userId)
    const sql = `update public.org_user set ${updates.join(', ')} where org_id = $${params.length - 1} and user_id = $${params.length}`
    await pool.query(sql, params)
    return NextResponse.json({ ok: true })
  } catch (e) {
    return NextResponse.json({ error: 'failed to update member' }, { status: 500 })
  }
}

// Remove a member from the org (admin only)
export async function DELETE(req: NextRequest) {
  const auth = await requireRole(req, 'admin')
  if (auth instanceof NextResponse) return auth
  const { orgId, userId: callerUserId } = auth
  const { userId } = await req.json().catch(() => ({}))
  if (!userId) return NextResponse.json({ error: 'userId required' }, { status: 400 })
  if (userId === callerUserId) return NextResponse.json({ error: 'cannot remove yourself' }, { status: 400 })
  const pool = getDbPool()
  if (!pool) return NextResponse.json({ error: 'db unavailable' }, { status: 500 })
  try {
    await pool.query(
      `delete from public.org_user where org_id = $1 and user_id = $2`,
      [orgId, userId]
    )
    return NextResponse.json({ ok: true })
  } catch (e) {
    return NextResponse.json({ error: 'failed to remove member' }, { status: 500 })
  }
}



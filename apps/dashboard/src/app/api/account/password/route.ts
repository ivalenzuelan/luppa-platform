import { NextRequest, NextResponse } from 'next/server'
import { getBearerToken, getUserIdFromToken } from '@/lib/authz'
import { createServerClient } from '@/lib/supabase'

// Allow any authenticated user to change own password
export async function POST(req: NextRequest) {
  const token = await getBearerToken(req)
  if (!token) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const userId = await getUserIdFromToken(token)
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

  const { newPassword } = await req.json().catch(() => ({}))
  if (!newPassword || String(newPassword).length < 8) {
    return NextResponse.json({ error: 'password too short' }, { status: 400 })
  }

  const supabase = createServerClient()
  const { error } = await supabase.auth.updateUser({ password: newPassword })
  if (error) return NextResponse.json({ error: error.message }, { status: 400 })
  return NextResponse.json({ ok: true })
}



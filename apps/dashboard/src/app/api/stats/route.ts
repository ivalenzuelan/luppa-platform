import { NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase'
import { query as sqlQuery, getDbPool } from '@/lib/db'

export async function GET() {
  try {
    const pool = getDbPool()

    if (pool) {
      const today = new Date(); today.setHours(0, 0, 0, 0)
      const [{ rows: totalItemsRows }, { rows: activeReportsRows }, { rows: pendingClaimsRows }, { rows: resolvedTodayRows }, { rows: recentActivityRows }] = await Promise.all([
        sqlQuery<{ count: string }>("SELECT COUNT(*)::int AS count FROM found_item"),
        sqlQuery<{ count: string }>("SELECT COUNT(*)::int AS count FROM lost_report WHERE status = 'open'"),
        sqlQuery<{ count: string }>("SELECT COUNT(*)::int AS count FROM claim WHERE status = 'pending'"),
        sqlQuery<{ count: string }>("SELECT COUNT(*)::int AS count FROM found_item WHERE status = 'claimed' AND updated_at >= $1", [today.toISOString()]),
        sqlQuery<any>(
          `SELECT id, textual_desc, status, created_at, updated_at, storage_id
           FROM found_item
           ORDER BY updated_at DESC
           LIMIT 10`
        )
      ])
      const stats = {
        totalItems: Number(totalItemsRows?.[0]?.count || 0),
        activeReports: Number(activeReportsRows?.[0]?.count || 0),
        pendingClaims: Number(pendingClaimsRows?.[0]?.count || 0),
        resolvedToday: Number(resolvedTodayRows?.[0]?.count || 0),
        recentActivity: recentActivityRows || []
      }
      return NextResponse.json(stats)
    } else {
      const supabase = createServerClient()
      const { count: totalItems } = await supabase
        .from('found_item')
        .select('*', { count: 'exact', head: true })

      const { count: activeReports } = await supabase
        .from('lost_report')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'open')

      const { count: pendingClaims } = await supabase
        .from('claim')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'pending')

      const today = new Date()
      today.setHours(0, 0, 0, 0)
      
      const { count: resolvedToday } = await supabase
        .from('found_item')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'claimed')
        .gte('updated_at', today.toISOString())

      const { data: recentActivity } = await supabase
        .from('found_item')
        .select(`
          id,
          textual_desc,
          status,
          created_at,
          updated_at,
          storage_locations:storage_id (
            name
          )
        `)
        .order('updated_at', { ascending: false })
        .limit(10)

      const stats = {
        totalItems: totalItems || 0,
        activeReports: activeReports || 0,
        pendingClaims: pendingClaims || 0,
        resolvedToday: resolvedToday || 0,
        recentActivity: recentActivity || []
      }
      return NextResponse.json(stats)
    }

    return NextResponse.json(stats)
  } catch (error) {
    console.error('Error fetching stats:', error)
    return NextResponse.json(
      { error: 'Failed to fetch statistics' },
      { status: 500 }
    )
  }
}
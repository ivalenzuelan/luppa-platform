import { NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase'

export async function GET() {
  try {
    const supabase = createServerClient()

    // Get total found items
    const { count: totalItems } = await supabase
      .from('found_item')
      .select('*', { count: 'exact', head: true })

    // Get active lost reports
    const { count: activeReports } = await supabase
      .from('lost_report')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'open')

    // Get pending claims
    const { count: pendingClaims } = await supabase
      .from('claim')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'pending')

    // Get items resolved today
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    
    const { count: resolvedToday } = await supabase
      .from('found_item')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'claimed')
      .gte('updated_at', today.toISOString())

    // Get recent activity (last 10 items)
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
  } catch (error) {
    console.error('Error fetching stats:', error)
    return NextResponse.json(
      { error: 'Failed to fetch statistics' },
      { status: 500 }
    )
  }
}
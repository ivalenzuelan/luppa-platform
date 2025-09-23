import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase'
import { query as sqlQuery, getDbPool } from '@/lib/db'

export async function GET(request: NextRequest) {
  try {
    // Prefer direct SQL via pooler if configured
    const pool = getDbPool()
    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status')
    const limit = parseInt(searchParams.get('limit') || '50')
    const offset = parseInt(searchParams.get('offset') || '0')

    if (pool) {
      const params: any[] = []
      let where = ''
      if (status && status !== 'all') {
        params.push(status)
        where = `WHERE status = $${params.length}`
      }
      params.push(limit)
      params.push(offset)
      const sql = `
        SELECT *
        FROM found_item
        ${where}
        ORDER BY created_at DESC
        LIMIT $${params.length - 1}
        OFFSET $${params.length}
      `
      const { rows } = await sqlQuery(sql, params)
      return NextResponse.json({ items: rows })
    } else {
      const supabase = createServerClient()
      let query = supabase
        .from('found_item')
        .select('*')
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1)

      if (status && status !== 'all') {
        query = query.eq('status', status as any)
      }

      const { data: items, error } = await query
      if (error) {
        console.error('Error fetching items:', error)
        return NextResponse.json(
          { error: 'Failed to fetch items' },
          { status: 500 }
        )
      }
      return NextResponse.json({ items: items || [] })
    }
  } catch (error) {
    console.error('API Error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
import { Pool } from 'pg'

let pool: Pool | null = null

export function getDbPool(): Pool | null {
  const connectionString = process.env.SUPABASE_DB_URL
  if (!connectionString) return null
  if (pool) return pool

  pool = new Pool({ connectionString, max: 5, idleTimeoutMillis: 30_000 })
  pool.on('error', (err) => {
    console.error('Postgres pool error', err)
  })
  return pool
}

export async function query<T = any>(sql: string, params: any[] = []): Promise<{ rows: T[] }> {
  const p = getDbPool()
  if (!p) throw new Error('SUPABASE_DB_URL not configured')
  const client = await p.connect()
  try {
    const res = await client.query<T>(sql, params)
    return { rows: res.rows }
  } finally {
    client.release()
  }
}


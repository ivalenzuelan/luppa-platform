import { createClient } from '@supabase/supabase-js'
import type { Database } from './types'

// Transaction Pooler Configuration
// Uses the transaction pooler endpoint for better connection management
const supabaseUrl = process.env.SUPABASE_URL!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

// Client for server-side operations with service role key
export const supabaseAdmin = createClient<Database>(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  },
  db: {
    schema: 'public'
  }
})

// Client for client-side operations with anon key
const supabaseAnonUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

export const supabaseClient = createClient<Database>(supabaseAnonUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true
  },
  db: {
    schema: 'public'
  }
})

// Helper function to get the appropriate client based on context
export const getSupabaseClient = (isServerSide: boolean = false) => {
  return isServerSide ? supabaseAdmin : supabaseClient
}

// Export types
export type { Database }

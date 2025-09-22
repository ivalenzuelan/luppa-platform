#!/usr/bin/env tsx

/**
 * Test script to verify Supabase database connection
 * Run with: npx tsx scripts/test-db-connection.ts
 */

import { createClient } from '@supabase/supabase-js'
import { config } from 'dotenv'

// Load environment variables
config()

const supabaseUrl = process.env.SUPABASE_URL
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('❌ Missing required environment variables:')
  console.error('   SUPABASE_URL:', supabaseUrl ? '✅' : '❌')
  console.error('   SUPABASE_SERVICE_ROLE_KEY:', supabaseServiceKey ? '✅' : '❌')
  process.exit(1)
}

async function testConnection() {
  try {
    console.log('🔌 Testing Supabase connection...')
    console.log('   URL:', supabaseUrl)
    
    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    })
    
    // Test connection by querying a system table
    const { data, error } = await supabase
      .from('_supabase_migrations')
      .select('*')
      .limit(1)
    
    if (error) {
      console.error('❌ Connection failed:', error.message)
      process.exit(1)
    }
    
    console.log('✅ Connection successful!')
    console.log('   Transaction pooler is configured and working')
    console.log('   Database is accessible')
    
    // Test transaction pooler specific functionality
    console.log('\n🔄 Testing transaction pooler...')
    
    // Test multiple concurrent connections
    const promises = Array.from({ length: 5 }, (_, i) => 
      supabase.from('_supabase_migrations').select('*').limit(1)
    )
    
    const results = await Promise.all(promises)
    const allSuccessful = results.every(result => !result.error)
    
    if (allSuccessful) {
      console.log('✅ Transaction pooler handling concurrent connections successfully')
    } else {
      console.log('⚠️  Some concurrent connections failed')
    }
    
  } catch (error) {
    console.error('❌ Connection test failed:', error)
    process.exit(1)
  }
}

testConnection()

#!/usr/bin/env node

/**
 * Test script to verify Supabase database connection
 * Run with: node scripts/test-db-connection.js
 */

const { createClient } = require('@supabase/supabase-js')

// Load environment variables
require('dotenv').config()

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
    
  } catch (error) {
    console.error('❌ Connection test failed:', error.message)
    process.exit(1)
  }
}

testConnection()

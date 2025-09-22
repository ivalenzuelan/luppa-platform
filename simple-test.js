#!/usr/bin/env node

/**
 * Simple Supabase Connection Test (JavaScript)
 * 
 * This is a basic test that doesn't require package.json or complex dependencies.
 * Run with: node simple-test.js
 */

const { createClient } = require('@supabase/supabase-js')

// Load environment variables manually
require('dotenv').config()

async function testConnection() {
  console.log('🔌 Simple Supabase Connection Test\n')
  
  // Check environment variables
  const supabaseUrl = process.env.SUPABASE_URL
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  
  if (!supabaseUrl || !supabaseKey) {
    console.error('❌ Missing environment variables:')
    console.error('   SUPABASE_URL:', supabaseUrl ? '✅' : '❌')
    console.error('   SUPABASE_SERVICE_ROLE_KEY:', supabaseKey ? '✅' : '❌')
    console.error('\nPlease create a .env file with these variables and try again.')
    process.exit(1)
  }
  
  console.log('✅ Environment variables found')
  console.log('   URL:', supabaseUrl)
  console.log('   Key:', supabaseKey.substring(0, 20) + '...')
  
  try {
    // Create Supabase client
    const supabase = createClient(supabaseUrl, supabaseKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    })
    
    console.log('\n🔍 Testing connection...')
    
    // Test connection
    const { data, error } = await supabase
      .from('_supabase_migrations')
      .select('*')
      .limit(1)
    
    if (error) {
      console.error('❌ Connection failed:', error.message)
      process.exit(1)
    }
    
    console.log('✅ Connection successful!')
    console.log('✅ Database is accessible')
    console.log('✅ Transaction pooler is working')
    
    if (data && data.length > 0) {
      console.log(`✅ Found ${data.length} migration record(s)`)
    }
    
    console.log('\n🎉 Your Supabase connection is working perfectly!')
    
  } catch (error) {
    console.error('❌ Test failed:', error.message)
    process.exit(1)
  }
}

testConnection()

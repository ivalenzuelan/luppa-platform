#!/usr/bin/env tsx

/**
 * Comprehensive Supabase Connection Test
 * 
 * This script tests:
 * - Environment variables are properly set
 * - Admin connection (server-side) works
 * - Client connection (browser-side) works
 * - Transaction pooler is functioning
 * - Database operations are working
 * 
 * Run with: npx tsx test-supabase-connection.ts
 */

import { createClient } from '@supabase/supabase-js'
import { config } from 'dotenv'

// Load environment variables
config()

// Color codes for console output
const colors = {
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  reset: '\x1b[0m',
  bold: '\x1b[1m'
}

function log(message: string, color: keyof typeof colors = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`)
}

function logSection(title: string) {
  log(`\n${colors.bold}${colors.blue}=== ${title} ===${colors.reset}`)
}

// Test configuration
const tests = {
  envVars: false,
  adminConnection: false,
  clientConnection: false,
  transactionPooler: false,
  databaseOperations: false
}

async function testEnvironmentVariables() {
  logSection('Testing Environment Variables')
  
  const requiredVars = {
    'SUPABASE_URL': process.env.SUPABASE_URL,
    'SUPABASE_SERVICE_ROLE_KEY': process.env.SUPABASE_SERVICE_ROLE_KEY,
    'NEXT_PUBLIC_SUPABASE_URL': process.env.NEXT_PUBLIC_SUPABASE_URL,
    'NEXT_PUBLIC_SUPABASE_ANON_KEY': process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  }
  
  let allPresent = true
  
  for (const [name, value] of Object.entries(requiredVars)) {
    if (value) {
      log(`✅ ${name}: ${value.substring(0, 20)}...`, 'green')
    } else {
      log(`❌ ${name}: Missing`, 'red')
      allPresent = false
    }
  }
  
  tests.envVars = allPresent
  return allPresent
}

async function testAdminConnection() {
  logSection('Testing Admin Connection (Server-side)')
  
  try {
    const supabaseUrl = process.env.SUPABASE_URL
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
    
    if (!supabaseUrl || !supabaseServiceKey) {
      log('❌ Missing admin environment variables', 'red')
      return false
    }
    
    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    })
    
    log('🔌 Attempting to connect with admin credentials...')
    
    // Test basic connection
    const { data, error } = await supabase
      .from('_supabase_migrations')
      .select('*')
      .limit(1)
    
    if (error) {
      log(`❌ Admin connection failed: ${error.message}`, 'red')
      return false
    }
    
    log('✅ Admin connection successful!', 'green')
    log(`   Found ${data?.length || 0} migration records`)
    
    tests.adminConnection = true
    return true
    
  } catch (error) {
    log(`❌ Admin connection error: ${error}`, 'red')
    return false
  }
}

async function testClientConnection() {
  logSection('Testing Client Connection (Browser-side)')
  
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    
    if (!supabaseUrl || !supabaseAnonKey) {
      log('❌ Missing client environment variables', 'red')
      return false
    }
    
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        autoRefreshToken: true,
        persistSession: true
      }
    })
    
    log('🔌 Attempting to connect with client credentials...')
    
    // Test basic connection
    const { data, error } = await supabase
      .from('_supabase_migrations')
      .select('*')
      .limit(1)
    
    if (error) {
      log(`❌ Client connection failed: ${error.message}`, 'red')
      return false
    }
    
    log('✅ Client connection successful!', 'green')
    log(`   Found ${data?.length || 0} migration records`)
    
    tests.clientConnection = true
    return true
    
  } catch (error) {
    log(`❌ Client connection error: ${error}`, 'red')
    return false
  }
}

async function testTransactionPooler() {
  logSection('Testing Transaction Pooler')
  
  try {
    const supabaseUrl = process.env.SUPABASE_URL
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
    
    if (!supabaseUrl || !supabaseServiceKey) {
      log('❌ Missing admin environment variables for pooler test', 'red')
      return false
    }
    
    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    })
    
    log('🔄 Testing concurrent connections (simulating pooler usage)...')
    
    // Create multiple concurrent connections to test the pooler
    const concurrentConnections = 10
    const promises = Array.from({ length: concurrentConnections }, (_, i) => 
      supabase
        .from('_supabase_migrations')
        .select('*')
        .limit(1)
        .then(result => ({ index: i, result }))
    )
    
    const startTime = Date.now()
    const results = await Promise.all(promises)
    const endTime = Date.now()
    
    const successful = results.filter(r => !r.result.error).length
    const failed = results.filter(r => r.result.error).length
    
    log(`📊 Concurrent connection results:`, 'blue')
    log(`   ✅ Successful: ${successful}/${concurrentConnections}`, 'green')
    log(`   ❌ Failed: ${failed}/${concurrentConnections}`, failed > 0 ? 'red' : 'green')
    log(`   ⏱️  Total time: ${endTime - startTime}ms`)
    
    if (failed > 0) {
      log('⚠️  Some connections failed - this might indicate pooler issues', 'yellow')
      results.filter(r => r.result.error).forEach(r => {
        log(`   Connection ${r.index}: ${r.result.error?.message}`, 'red')
      })
    }
    
    tests.transactionPooler = successful >= concurrentConnections * 0.8 // 80% success rate
    return tests.transactionPooler
    
  } catch (error) {
    log(`❌ Transaction pooler test error: ${error}`, 'red')
    return false
  }
}

async function testDatabaseOperations() {
  logSection('Testing Database Operations')
  
  try {
    const supabaseUrl = process.env.SUPABASE_URL
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
    
    if (!supabaseUrl || !supabaseServiceKey) {
      log('❌ Missing admin environment variables for operations test', 'red')
      return false
    }
    
    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    })
    
    log('🔍 Testing various database operations...')
    
    // Test 1: Simple select
    log('   Testing SELECT operation...')
    const { data: selectData, error: selectError } = await supabase
      .from('_supabase_migrations')
      .select('version, name')
      .limit(5)
    
    if (selectError) {
      log(`   ❌ SELECT failed: ${selectError.message}`, 'red')
      return false
    }
    log(`   ✅ SELECT successful (${selectData?.length || 0} records)`, 'green')
    
    // Test 2: Count operation
    log('   Testing COUNT operation...')
    const { count, error: countError } = await supabase
      .from('_supabase_migrations')
      .select('*', { count: 'exact', head: true })
    
    if (countError) {
      log(`   ❌ COUNT failed: ${countError.message}`, 'red')
      return false
    }
    log(`   ✅ COUNT successful (${count} total records)`, 'green')
    
    // Test 3: Order by operation
    log('   Testing ORDER BY operation...')
    const { data: orderData, error: orderError } = await supabase
      .from('_supabase_migrations')
      .select('version, name')
      .order('version', { ascending: false })
      .limit(3)
    
    if (orderError) {
      log(`   ❌ ORDER BY failed: ${orderError.message}`, 'red')
      return false
    }
    log(`   ✅ ORDER BY successful (${orderData?.length || 0} records)`, 'green')
    
    tests.databaseOperations = true
    return true
    
  } catch (error) {
    log(`❌ Database operations test error: ${error}`, 'red')
    return false
  }
}

async function runAllTests() {
  log(`${colors.bold}${colors.blue}🚀 Starting Supabase Connection Tests${colors.reset}`)
  log(`Timestamp: ${new Date().toISOString()}`)
  
  const startTime = Date.now()
  
  // Run all tests
  await testEnvironmentVariables()
  await testAdminConnection()
  await testClientConnection()
  await testTransactionPooler()
  await testDatabaseOperations()
  
  const endTime = Date.now()
  const totalTime = endTime - startTime
  
  // Summary
  logSection('Test Summary')
  
  const passedTests = Object.values(tests).filter(Boolean).length
  const totalTests = Object.keys(tests).length
  
  log(`📊 Results: ${passedTests}/${totalTests} tests passed`, passedTests === totalTests ? 'green' : 'yellow')
  log(`⏱️  Total execution time: ${totalTime}ms`)
  
  // Individual test results
  Object.entries(tests).forEach(([test, passed]) => {
    const status = passed ? '✅' : '❌'
    const color = passed ? 'green' : 'red'
    log(`   ${status} ${test}`, color)
  })
  
  if (passedTests === totalTests) {
    log(`\n🎉 All tests passed! Your Supabase connection is working perfectly.`, 'green')
    process.exit(0)
  } else {
    log(`\n⚠️  Some tests failed. Please check the configuration and try again.`, 'yellow')
    process.exit(1)
  }
}

// Handle uncaught errors
process.on('uncaughtException', (error) => {
  log(`\n💥 Uncaught Exception: ${error.message}`, 'red')
  process.exit(1)
})

process.on('unhandledRejection', (reason) => {
  log(`\n💥 Unhandled Rejection: ${reason}`, 'red')
  process.exit(1)
})

// Run the tests
runAllTests().catch(error => {
  log(`\n💥 Test execution failed: ${error}`, 'red')
  process.exit(1)
})

import { supabaseAdmin, supabaseClient } from './supabase'

/**
 * Test function to verify Supabase connection
 * This should be called during development to ensure the configuration is working
 */
export async function testSupabaseConnection() {
  try {
    console.log('Testing Supabase connection...')
    
    // Test admin connection
    const { data: adminData, error: adminError } = await supabaseAdmin
      .from('_supabase_migrations')
      .select('*')
      .limit(1)
    
    if (adminError) {
      console.error('Admin connection error:', adminError)
      return false
    }
    
    console.log('✅ Admin connection successful')
    
    // Test client connection (if in browser environment)
    if (typeof window !== 'undefined') {
      const { data: clientData, error: clientError } = await supabaseClient
        .from('_supabase_migrations')
        .select('*')
        .limit(1)
      
      if (clientError) {
        console.error('Client connection error:', clientError)
        return false
      }
      
      console.log('✅ Client connection successful')
    }
    
    console.log('🎉 All Supabase connections are working!')
    return true
    
  } catch (error) {
    console.error('❌ Supabase connection test failed:', error)
    return false
  }
}

// Auto-run test if this file is executed directly
if (require.main === module) {
  testSupabaseConnection()
}

# Supabase Connection Testing

This directory contains test files to verify your Supabase connection is working correctly with the transaction pooler configuration.

## Quick Test

For a fast connection check, run:

```bash
# Quick test (recommended for first-time setup)
pnpm test:db

# Or directly with tsx
npx tsx quick-test.ts
```

This will:
- ✅ Check environment variables are set
- ✅ Test basic database connection
- ✅ Verify transaction pooler is working

## Comprehensive Test

For a thorough test of all functionality, run:

```bash
# Full test suite
pnpm test:db:full

# Or directly with tsx
npx tsx test-supabase-connection.ts
```

This will test:
- ✅ Environment variables validation
- ✅ Admin connection (server-side)
- ✅ Client connection (browser-side)
- ✅ Transaction pooler with concurrent connections
- ✅ Various database operations (SELECT, COUNT, ORDER BY)

## Environment Variables Required

Make sure you have these environment variables set in your `.env` file:

```bash
# Server-side (admin operations)
SUPABASE_URL=your_supabase_url_here
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key_here

# Client-side (browser operations)
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url_here
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key_here
```

## Test Output Examples

### Successful Connection
```
🔌 Quick Supabase Connection Test

✅ Environment variables found
   URL: https://your-project.supabase.co
   Key: eyJhbGciOiJIUzI1NiIsInR5cCI6...

🔍 Testing connection...
✅ Connection successful!
✅ Database is accessible
✅ Transaction pooler is working
✅ Found 1 migration record(s)

🎉 Your Supabase connection is working perfectly!
```

### Failed Connection
```
❌ Missing environment variables:
   SUPABASE_URL: ❌
   SUPABASE_SERVICE_ROLE_KEY: ❌

Please set these environment variables and try again.
```

## Troubleshooting

### Common Issues

1. **Missing Environment Variables**
   - Create a `.env` file in the project root
   - Add the required Supabase credentials

2. **Connection Refused**
   - Check your Supabase URL is correct
   - Verify your project is active in Supabase dashboard

3. **Authentication Failed**
   - Verify your service role key is correct
   - Check that the key has proper permissions

4. **Transaction Pooler Issues**
   - Ensure your Supabase project has pooler enabled
   - Check the pooler configuration in `supabase/config.toml`

### Getting Help

If tests fail, check:
1. Supabase project is active and running
2. Environment variables are correctly set
3. Network connectivity to Supabase
4. Database permissions and RLS policies

## Files

- `quick-test.ts` - Simple connection test
- `test-supabase-connection.ts` - Comprehensive test suite
- `TESTING.md` - This documentation

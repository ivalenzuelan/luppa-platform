# Database Package

This package provides Supabase database configuration and utilities for the Luppa Platform.

## Configuration

The package is configured to use Supabase with the **Transaction Pooler** approach for optimal connection management.

### Environment Variables

Make sure you have the following environment variables set:

```bash
# For client-side usage (widget, dashboard)
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url_here
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key_here

# For server-side usage (AI service, database operations)
SUPABASE_URL=your_supabase_url_here
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key_here

# Widget specific (Vite environment variables)
VITE_SUPABASE_URL=your_supabase_url_here
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key_here
```

### Usage

#### Server-side (with admin privileges)
```typescript
import { supabaseAdmin } from '@luppa/database'

// Use for operations that require elevated privileges
const { data, error } = await supabaseAdmin
  .from('users')
  .select('*')
```

#### Client-side (with user context)
```typescript
import { supabaseClient } from '@luppa/database'

// Use for user-facing operations
const { data, error } = await supabaseClient
  .from('conversations')
  .select('*')
```

#### Context-aware client selection
```typescript
import { getSupabaseClient } from '@luppa/database'

// Automatically selects the appropriate client based on context
const supabase = getSupabaseClient(isServerSide)
```

### Testing Connection

```typescript
import { testSupabaseConnection } from '@luppa/database'

// Test the connection
const isConnected = await testSupabaseConnection()
```

## Transaction Pooler Benefits

- **Better Connection Management**: Reuses database connections efficiently
- **Improved Performance**: Reduces connection overhead
- **Scalability**: Handles more concurrent connections
- **Resource Efficiency**: Optimizes database resource usage

## Supabase Configuration

The transaction pooler is configured in `supabase/config.toml`:

```toml
[db.pooler]
enabled = true
port = 54329
pool_mode = "transaction"
default_pool_size = 20
max_client_conn = 100
```

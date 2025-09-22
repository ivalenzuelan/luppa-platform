// Re-export database types from @luppa/database (when available)
// export type { Database } from '@luppa/database'

// Define Database type for Supabase
export interface Database {
  public: {
    Tables: {
      found_items: {
        Row: FoundItem
        Insert: Omit<FoundItem, 'id' | 'created_at' | 'updated_at'>
        Update: Partial<Omit<FoundItem, 'id' | 'created_at' | 'updated_at'>>
        Relationships: any[]
      }
      lost_reports: {
        Row: LostReport
        Insert: Omit<LostReport, 'id' | 'created_at' | 'updated_at'>
        Update: Partial<Omit<LostReport, 'id' | 'created_at' | 'updated_at'>>
        Relationships: any[]
      }
      storage_locations: {
        Row: {
          id: string
          name: string
          address: string
          created_at: string
          updated_at: string
        }
        Insert: any
        Update: any
        Relationships: any[]
      }
      claims: {
        Row: {
          id: string
          status: ClaimStatus
          created_at: string
          updated_at: string
        }
        Insert: any
        Update: any
        Relationships: any[]
      }
      [key: string]: {
        Row: Record<string, any>
        Insert: Record<string, any>
        Update: Record<string, any>
        Relationships: any[]
      }
    }
    Views: {
      [key: string]: {
        Row: Record<string, any>
        Relationships: any[]
      }
    }
    Functions: {
      [key: string]: {
        Args: Record<string, any>
        Returns: any
      }
    }
    Enums: {
      [key: string]: string
    }
    CompositeTypes: {
      [key: string]: Record<string, any>
    }
  }
}

// Define missing types that are referenced but not yet in @luppa/database
export interface FoundItem {
    id: string
    org_id: string
    storage_id: string
    category: string
    brand?: string
    model?: string
    color_primary?: string
    serial_hash?: Uint8Array // From your schema
    textual_desc: string
    found_at_ts: Date
    found_at_place: string
    status: ItemStatus
    cluster_id?: string // From your schema
    attributes?: Record<string, any>
    created_by?: string // From your schema (org_user id)
    created_at: Date
    updated_at: Date
  }
  
  export interface LostReport {
    id: string
    org_id: string
    end_user_id: string // From your schema
    category: string
    brand?: string
    model?: string
    color_primary?: string
    textual_desc: string
    lost_from_ts: Date
    lost_to_ts: Date
    lost_place: string
    status: ReportStatus
    attributes?: Record<string, any> // From your schema
    created_at: Date
    updated_at: Date
  }
  
  export interface MatchCandidate {
    id: string
    org_id: string // From your schema
    conversation_id: string // From your schema
    lost_report_id: string // From your schema
    found_item_id: string // From your schema
    found_item: FoundItem // This would be a joined relation
    score: number
    state: 'active' | 'ruled_out' | 'selected' // From your schema CHECK constraint
    rationale?: Record<string, any> // From your schema
    created_at: Date
    updated_at: Date
  }
  
  export interface Question {
    id: string
    conversation_id: string // From your schema
    asks_about?: string // From your schema
    text: string
    type: 'multiple_choice' | 'text' | 'image_choice' // Your custom type
    options?: string[] // This would map to the jsonb 'options' field
    helpsDistinguish: string[] // Your custom field for UI logic
    created_at: Date // From your schema
  }
  
  // Enum types - CORRECTED to match your actual database
  export type ItemStatus = 'stored' | 'claimed' | 'disposed' | 'transferred' // From your schema
  export type ReportStatus = 'open' | 'matched' | 'closed' | 'withdrawn' // From your schema  
  export type DecisionType = 'FOUND' | 'NOT_FOUND' | 'ESCALATE_HUMAN' // From your schema (uppercase)
  export type ClaimStatus = 'pending' | 'approved' | 'rejected' | 'fulfilled' // From your schema
  
  // Additional types from your schema that are referenced
  export interface Conversation {
    id: string
    org_id: string
    lost_report_id: string
    locale: string
    started_at: Date
    closed_at?: Date
    created_at: Date
    updated_at: Date
  }
  
  export interface Message {
    id: string
    conversation_id: string
    role: 'user' | 'system' | 'finder_agent' | 'reductor_agent' // From your schema CHECK
    content: string
    payload?: Record<string, any>
    created_at: Date
  }
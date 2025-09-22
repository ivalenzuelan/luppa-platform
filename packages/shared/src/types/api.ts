// API Request/Response types

import { ChatMessage, MatchCandidate } from "./chat"

// Chat API
export interface SendMessageRequest {
    conversationId?: string
    message: string
    attachments?: File[]
    userId: string
    orgId: string
  }
  
  export interface SendMessageResponse {
    success: boolean
    conversationId: string
    message: {
      id: string
      role: 'user' | 'assistant' | 'system'
      content: string
      timestamp: Date
    }
    response?: {
      type: 'text' | 'question' | 'matches' | 'decision'
      content: string
      data?: any
    }
  }
  
  // Found Items API
  export interface CreateFoundItemRequest {
    orgId: string
    storageId: string
    category: string
    brand?: string
    model?: string
    colorPrimary?: string
    textualDesc: string
    foundAtTs: Date
    foundAtPlace: string
    attributes?: Record<string, any>
  }
  
  export interface SearchItemsRequest {
    orgId: string
    query: string
    category?: string
    limit?: number
  }
  
  // AI Service API
  export interface AIProcessMessageRequest {
    conversationId: string
    userMessage: string
    userId: string
    history?: ChatMessage[]
  }
  
  export interface AIProcessMessageResponse {
    response: string
    action: 'continue' | 'ask_question' | 'present_matches' | 'make_decision'
    matches?: MatchCandidate[]
    question?: string
    confidence: number
    nextStep?: 'finder' | 'reductor' | 'decision'
  }
  
  // Authentication
  export interface AuthUser {
    id: string
    email: string
    name?: string
    role: 'admin' | 'agent' | 'viewer' | 'end_user'
    orgId: string
  }
  
  export interface LoginRequest {
    email: string
    password: string
    orgSlug?: string
  }
// Chat-specific types
import type { FoundItem } from './database'

export interface ChatMessage {
    id: string
    conversationId: string
    role: 'user' | 'system' | 'finder_agent' | 'reductor_agent'
    content: string
    payload?: {
      matches?: MatchCandidate[]
      question?: Question
      decision?: any // TODO: Define Decision type
      metadata?: Record<string, any>
    }
    timestamp: Date
  }
  
  export interface ConversationState {
    id: string
    status: 'active' | 'waiting_for_input' | 'completed' | 'escalated'
    currentAgent: 'finder' | 'reductor'
    confidence: number
    matchedItemId?: string
    questionsAsked: number
  }
  
  export interface MatchCandidate {
    id: string
    foundItem: FoundItem
    score: number
    reasoning: string
    highlights: string[] // Why this match was suggested
  }
  
  export interface Question {
    id: string
    text: string
    type: 'multiple_choice' | 'text' | 'image_choice'
    options?: string[]
    helpsDistinguish: string[] // Which items this question helps distinguish
  }
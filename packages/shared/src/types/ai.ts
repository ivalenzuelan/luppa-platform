// AI Agent types
import type { ChatMessage } from './chat'
import type { FoundItem, LostReport, MatchCandidate } from './database'

export interface AgentContext {
    conversationId: string
    userId: string
    orgId: string
    history: ChatMessage[]
    availableTools: string[]
  }
  
  export interface AgentResponse {
    type: 'response' | 'question' | 'action'
    content: string
    data?: {
      matches?: MatchCandidate[]
      nextStep?: 'continue' | 'switch_agent' | 'escalate'
      confidence?: number
    }
    metadata: {
      agent: 'finder' | 'reductor'
      processingTime: number
      tokensUsed: number
    }
  }
  
  export interface EmbeddingVector {
    text: number[]
    image?: number[]
    metadata: {
      model: string
      dimensions: number
      generatedAt: Date
    }
  }
  
  export interface SimilaritySearchResult {
    item: FoundItem | LostReport
    score: number
    explanation: string
    matchingFields: string[]
  }
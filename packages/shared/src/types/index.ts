// Main exports
export * from './api'
export * from './chat'
export * from './components'
export * from './ai'
// Database exports are handled separately to avoid conflicts

// Utility types
export type Optional<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>
export type RequiredBy<T, K extends keyof T> = T & Required<Pick<T, K>>

// React-specific types
export interface BaseComponentProps {
  className?: string
  children?: any // TODO: Import React types when available
  testId?: string
}

export interface LoadingState {
  isLoading: boolean
  error?: string
}
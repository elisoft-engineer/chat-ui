export type ProviderKind =
  | 'openai'
  | 'openai-compatible'
  | 'openrouter'
  | 'anthropic'
  | 'gemini'
  | 'groq'
  | 'mistral'
  | 'deepseek'
export type MessageRole = 'user' | 'assistant' | 'system'
export type VisualQuality = 'auto' | 'low' | 'balanced' | 'high'
export type MotionPreference = 'system' | 'reduced' | 'full'
export type ColorTheme = 'system' | 'light' | 'dark'

export interface ProviderProfile {
  id: string
  name: string
  kind: ProviderKind
  baseUrl: string
  model: string
  modelLabel?: string
  apiKey: string
  headersJson: string
  optionsJson: string
  updatedAt: number
}

export interface ModelOption {
  id: string
  label: string
}

export interface ChatMessage {
  id: string
  role: MessageRole
  content: string
  createdAt: number
  modelName?: string
  status?: 'streaming' | 'stopped' | 'error'
  error?: string
}

export interface Conversation {
  id: string
  title: string
  pendingTitle?: string
  providerId: string
  model: string
  messages: ChatMessage[]
  createdAt: number
  updatedAt: number
}

export interface AppSettings {
  workspaceName?: string
  theme: ColorTheme
  visualQuality: VisualQuality
  motion: MotionPreference
  ambientEffects: boolean
  preferredProviderId?: string
}

export const defaultSettings: AppSettings = {
  theme: 'system',
  visualQuality: 'auto',
  motion: 'system',
  ambientEffects: true,
}

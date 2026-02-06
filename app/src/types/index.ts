// Global Electron API type declaration
declare global {
  interface Window {
    electronAPI?: {
      sendCommand: (command: string, payload?: unknown) => Promise<{ success: boolean; error?: string; [key: string]: unknown }>
      onAgentEvent: (callback: (event: string, data: unknown) => void) => void
      removeAgentEventListener: () => void
      openPath: (path: string) => Promise<void>
    }
  }
}

export interface AgentStatus {
  status: string
  pid: number
  uptime: number
  config: {
    anthropicConfigured: boolean
    perplexityConfigured: boolean
    geminiConfigured: boolean
  }
  vault: {
    path: string
    projectCount: number
  }
  killChain: {
    projectId: string | null
    sessionId: string | null
  } | null
}

export interface WorkflowEvent {
  event: string
  data: Record<string, unknown>
  timestamp: number
}

export interface ThesisAnalysis {
  problem?: string
  domain?: string
  components?: string[]
  novelAspects?: string[]
  priorArtAreas?: string[]
  patentese_summary?: string
  technicalField?: string
  raw?: string
}

export interface ApiUsage {
  anthropic: {
    calls: number
    inputTokens: number
    outputTokens: number
    estimatedCost: string
  }
  perplexity: {
    calls: number
    queries: number
    estimatedCost: string
  }
  totalEstimatedCost: string
}

export type Signal = 'RED_LIGHT' | 'YELLOW_LIGHT' | 'GREEN_LIGHT'

export interface ValidationReference {
  reference: string
  element: string
  quote: string
}

export interface StrikeResult {
  strike: number
  attempt: number
  signal: Signal
  criticism: string
  references?: ValidationReference[]
}

export interface DraftEvolution {
  version: number
  strikes: StrikeResult[]
  finalSignal: Signal | null
  pivotReason: string | null
}

export interface ValidationEvolution {
  drafts: DraftEvolution[]
  totalStrikes: number
  pivots: number
}

export interface FinalVerdict {
  signal: Signal
  draftVersion: number
  message: string
}

export interface PhaseData {
  thesis?: ThesisAnalysis
  killQueries?: { web: string[], academic: string[], patents: string[] }
  searchResults?: { total: number, web: number, academic: number, patents: number, topThreats: string[] }
  threatMatrix?: { high: string[], medium: string[], low: string[] }
  claimsV1?: string
  validationHistory?: { strike: number, verdict: string, angle: string, criticism: string, changes: string, references?: ValidationReference[] }[]
  claimsFinal?: string
  evolution?: ValidationEvolution
  finalVerdict?: FinalVerdict
  currentDraft?: number
  currentStrike?: number
}

export type WorkflowTab = 'progress' | 'claims'

export type View = 'home' | 'workflow' | 'settings'

export interface Project {
  id: string
  name: string
  createdAt: string
  updatedAt: string
  status: string
  currentPhase?: string
}

export interface AgentActivity {
  agent: 'Investigator' | 'Examiner' | 'Architect' | 'System'
  action: string
  target?: string
  status: 'running' | 'complete' | 'error'
  timestamp: number
}

export interface IndependentClaim {
  claimNumber: number
  preamble: string
  transition: string
  body: string[]
}

export interface DependentClaim {
  claimNumber: number
  parentClaim: number
  text: string
}

export interface ClaimsData {
  independentClaims?: IndependentClaim[]
  dependentClaims?: DependentClaim[]
  claimCount?: { independent: number, dependent: number, total: number }
}

export interface DisplayClaim {
  id: string
  type: 'independent' | 'dependent'
  claimNumber: number
  text: string
  parentClaim?: number
}

export interface TestResult {
  success: boolean
  message?: string
  error?: string
}

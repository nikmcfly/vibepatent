import { useReducer, useEffect, useRef, createContext, useContext, useCallback } from 'react'
import type { ReactNode } from 'react'
import type {
  View, WorkflowTab, AgentStatus, WorkflowEvent, PhaseData,
  ApiUsage, Project, TestResult, ThesisAnalysis,
  Signal, DraftEvolution, FinalVerdict, ValidationReference
} from '../types'
import { STRIKE_ANGLES, DEMO_THESIS, DEMO_PHASE_DATA, DEMO_CLAIMS } from '../constants'
import { generateProjectName } from '../utils'

// ── State shape ──────────────────────────────────────────────────────────────

export interface AppState {
  view: View
  completedProjectId: string | null
  isDemoMode: boolean
  showWelcomeModal: boolean

  agentStatus: AgentStatus | null
  events: WorkflowEvent[]
  isRunning: boolean
  currentPhase: string | null
  apiUsage: ApiUsage | null

  thesis: string
  projectName: string
  originalThesis: string

  anthropicKey: string
  perplexityKey: string
  geminiKey: string
  testingAnthropicKey: boolean
  testingPerplexityKey: boolean
  testingGeminiKey: boolean
  anthropicTestResult: TestResult | null
  perplexityTestResult: TestResult | null
  geminiTestResult: TestResult | null

  claimsPreview: string | null
  resultsTab: WorkflowTab
  expandedSections: Set<string>
  phaseData: PhaseData

  maxDrafts: number
  maxStrikes: number
  maxRetries: number

  showContinueModal: boolean
  additionalIterations: number
  showPPAPreview: boolean
  ppaContent: string | null
  ppaPath: string | null

  projects: Project[]
  loadingProjects: boolean
}

// ── Actions ──────────────────────────────────────────────────────────────────

type Action =
  | { type: 'SET_VIEW'; view: View }
  | { type: 'SET_AGENT_STATUS'; status: AgentStatus | null }
  | { type: 'ADD_EVENT'; event: WorkflowEvent }
  | { type: 'SET_EVENTS'; events: WorkflowEvent[] }
  | { type: 'SET_RUNNING'; running: boolean }
  | { type: 'SET_PHASE'; phase: string | null }
  | { type: 'SET_THESIS'; thesis: string }
  | { type: 'SET_PROJECT_NAME'; name: string }
  | { type: 'SET_ORIGINAL_THESIS'; thesis: string }
  | { type: 'SET_API_KEY'; provider: 'anthropic' | 'perplexity' | 'gemini'; key: string }
  | { type: 'SET_TESTING'; provider: 'anthropic' | 'perplexity' | 'gemini'; testing: boolean }
  | { type: 'SET_TEST_RESULT'; provider: 'anthropic' | 'perplexity' | 'gemini'; result: TestResult | null }
  | { type: 'SET_CLAIMS_PREVIEW'; claims: string | null }
  | { type: 'SET_RESULTS_TAB'; tab: WorkflowTab }
  | { type: 'SET_EXPANDED_SECTIONS'; sections: Set<string> }
  | { type: 'TOGGLE_SECTION'; section: string }
  | { type: 'SET_PHASE_DATA'; data: PhaseData }
  | { type: 'UPDATE_PHASE_DATA'; update: Partial<PhaseData> }
  | { type: 'MERGE_PHASE_DATA'; merger: (prev: PhaseData) => PhaseData }
  | { type: 'SET_API_USAGE'; usage: ApiUsage | null }
  | { type: 'SET_COMPLETED_PROJECT_ID'; id: string | null }
  | { type: 'SET_VALIDATION_CONFIG'; maxDrafts: number; maxStrikes: number; maxRetries: number }
  | { type: 'SET_SHOW_CONTINUE_MODAL'; show: boolean }
  | { type: 'SET_ADDITIONAL_ITERATIONS'; count: number }
  | { type: 'SET_PPA'; show: boolean; content?: string | null; path?: string | null }
  | { type: 'SET_PROJECTS'; projects: Project[] }
  | { type: 'SET_LOADING_PROJECTS'; loading: boolean }
  | { type: 'SET_WELCOME_MODAL'; show: boolean }
  | { type: 'SET_DEMO_MODE'; enabled: boolean }
  | { type: 'LOAD_DEMO' }
  | { type: 'EXIT_DEMO' }
  | { type: 'RESET_WORKFLOW' }
  | { type: 'START_KILLCHAIN'; thesis: string; projectName: string }

// ── Initial state ────────────────────────────────────────────────────────────

function createInitialState(): AppState {
  const hasSeenWelcome = localStorage.getItem('vibepatent_seen_welcome')
  return {
    view: 'home',
    completedProjectId: null,
    isDemoMode: false,
    showWelcomeModal: !hasSeenWelcome,

    agentStatus: null,
    events: [],
    isRunning: false,
    currentPhase: null,
    apiUsage: null,

    thesis: '',
    projectName: '',
    originalThesis: '',

    anthropicKey: '',
    perplexityKey: '',
    geminiKey: '',
    testingAnthropicKey: false,
    testingPerplexityKey: false,
    testingGeminiKey: false,
    anthropicTestResult: null,
    perplexityTestResult: null,
    geminiTestResult: null,

    claimsPreview: null,
    resultsTab: 'progress',
    expandedSections: new Set(['current']),
    phaseData: {},

    maxDrafts: 7,
    maxStrikes: 7,
    maxRetries: 3,

    showContinueModal: false,
    additionalIterations: 3,
    showPPAPreview: false,
    ppaContent: null,
    ppaPath: null,

    projects: [],
    loadingProjects: false,
  }
}

// ── Constants ────────────────────────────────────────────────────────────────

const MAX_EVENTS = 500

// ── Reducer ──────────────────────────────────────────────────────────────────

function appReducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'SET_VIEW':
      return { ...state, view: action.view }
    case 'SET_AGENT_STATUS':
      return { ...state, agentStatus: action.status }
    case 'ADD_EVENT': {
      const newEvents = [...state.events, action.event]
      return { ...state, events: newEvents.length > MAX_EVENTS ? newEvents.slice(-MAX_EVENTS) : newEvents }
    }
    case 'SET_EVENTS':
      return { ...state, events: action.events }
    case 'SET_RUNNING':
      return { ...state, isRunning: action.running }
    case 'SET_PHASE':
      return { ...state, currentPhase: action.phase }
    case 'SET_THESIS':
      return { ...state, thesis: action.thesis }
    case 'SET_PROJECT_NAME':
      return { ...state, projectName: action.name }
    case 'SET_ORIGINAL_THESIS':
      return { ...state, originalThesis: action.thesis }
    case 'SET_API_KEY': {
      const keyMap = { anthropic: 'anthropicKey', perplexity: 'perplexityKey', gemini: 'geminiKey' } as const
      return { ...state, [keyMap[action.provider]]: action.key }
    }
    case 'SET_TESTING': {
      const testMap = { anthropic: 'testingAnthropicKey', perplexity: 'testingPerplexityKey', gemini: 'testingGeminiKey' } as const
      return { ...state, [testMap[action.provider]]: action.testing }
    }
    case 'SET_TEST_RESULT': {
      const resultMap = { anthropic: 'anthropicTestResult', perplexity: 'perplexityTestResult', gemini: 'geminiTestResult' } as const
      return { ...state, [resultMap[action.provider]]: action.result }
    }
    case 'SET_CLAIMS_PREVIEW':
      return { ...state, claimsPreview: action.claims }
    case 'SET_RESULTS_TAB':
      return { ...state, resultsTab: action.tab }
    case 'SET_EXPANDED_SECTIONS':
      return { ...state, expandedSections: action.sections }
    case 'TOGGLE_SECTION': {
      const newSections = new Set(state.expandedSections)
      if (newSections.has(action.section)) {
        newSections.delete(action.section)
      } else {
        newSections.add(action.section)
      }
      return { ...state, expandedSections: newSections }
    }
    case 'SET_PHASE_DATA':
      return { ...state, phaseData: action.data }
    case 'UPDATE_PHASE_DATA':
      return { ...state, phaseData: { ...state.phaseData, ...action.update } }
    case 'MERGE_PHASE_DATA':
      return { ...state, phaseData: action.merger(state.phaseData) }
    case 'SET_API_USAGE':
      return { ...state, apiUsage: action.usage }
    case 'SET_COMPLETED_PROJECT_ID':
      return { ...state, completedProjectId: action.id }
    case 'SET_VALIDATION_CONFIG':
      return { ...state, maxDrafts: action.maxDrafts, maxStrikes: action.maxStrikes, maxRetries: action.maxRetries }
    case 'SET_SHOW_CONTINUE_MODAL':
      return { ...state, showContinueModal: action.show }
    case 'SET_ADDITIONAL_ITERATIONS':
      return { ...state, additionalIterations: action.count }
    case 'SET_PPA':
      return {
        ...state,
        showPPAPreview: action.show,
        ppaContent: action.content !== undefined ? action.content : state.ppaContent,
        ppaPath: action.path !== undefined ? action.path : state.ppaPath
      }
    case 'SET_PROJECTS':
      return { ...state, projects: action.projects }
    case 'SET_LOADING_PROJECTS':
      return { ...state, loadingProjects: action.loading }
    case 'SET_WELCOME_MODAL':
      return { ...state, showWelcomeModal: action.show }
    case 'SET_DEMO_MODE':
      return { ...state, isDemoMode: action.enabled }
    case 'LOAD_DEMO':
      return {
        ...state,
        isDemoMode: true,
        originalThesis: DEMO_THESIS,
        phaseData: DEMO_PHASE_DATA,
        claimsPreview: DEMO_CLAIMS,
        currentPhase: 'COMPLETED',
        projectName: 'Blockchain Toaster (Demo)',
        view: 'workflow'
      }
    case 'EXIT_DEMO':
      return {
        ...state,
        isDemoMode: false,
        originalThesis: '',
        phaseData: {},
        claimsPreview: null,
        currentPhase: null,
        projectName: '',
        view: 'home'
      }
    case 'RESET_WORKFLOW':
      return {
        ...state,
        events: [],
        isRunning: true,
        currentPhase: 'THESIS_INTAKE',
        resultsTab: 'progress',
        expandedSections: new Set(['current']),
        claimsPreview: null,
        completedProjectId: null,
        phaseData: {}
      }
    case 'START_KILLCHAIN':
      return {
        ...state,
        events: [],
        isRunning: true,
        currentPhase: 'THESIS_INTAKE',
        view: 'workflow',
        resultsTab: 'progress',
        expandedSections: new Set(['current']),
        claimsPreview: null,
        completedProjectId: null,
        phaseData: {},
        originalThesis: action.thesis
      }
    default:
      return state
  }
}

// ── Context ──────────────────────────────────────────────────────────────────

interface AppContextValue {
  state: AppState
  dispatch: React.Dispatch<Action>
  fetchProjects: () => Promise<void>
  fetchStatus: () => Promise<void>
  loadProjectById: (projectId: string) => Promise<boolean>
  saveSettings: () => Promise<void>
  startKillChain: () => Promise<void>
  handleWelcomeClose: () => void
  handleWelcomeGoToSettings: () => void
  loadDemoProject: () => void
  exitDemoMode: () => void
}

const AppContext = createContext<AppContextValue | null>(null)

// ── Provider ─────────────────────────────────────────────────────────────────

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(appReducer, undefined, createInitialState)
  const eventLogRef = useRef<HTMLDivElement>(null)

  // ── Fetch projects ─────────────────────────────────────────────────────────
  const fetchProjects = useCallback(async () => {
    if (!window.electronAPI?.sendCommand) return
    dispatch({ type: 'SET_LOADING_PROJECTS', loading: true })
    try {
      const response = await window.electronAPI.sendCommand('vault:list') as { success?: boolean; projects?: Project[]; data?: { projects?: Project[] } | Project[] }
      let projectList: Project[] = []

      if (response?.projects && Array.isArray(response.projects)) {
        projectList = response.projects
      } else if (response?.data) {
        const data = response.data as { projects?: Project[] } | Project[]
        if ('projects' in data && data.projects) {
          projectList = data.projects
        } else if (Array.isArray(data)) {
          projectList = data
        }
      }

      console.log('[Projects] Found', projectList.length, 'projects')

      if (Array.isArray(projectList) && projectList.length > 0) {
        const sorted = [...projectList].sort((a: Project, b: Project) => {
          const dateA = new Date(b.updatedAt || b.createdAt || 0).getTime()
          const dateB = new Date(a.updatedAt || a.createdAt || 0).getTime()
          return dateA - dateB
        })
        dispatch({ type: 'SET_PROJECTS', projects: sorted })
      }
    } catch (e) {
      console.error('[Projects] Failed to fetch:', e)
    }
    dispatch({ type: 'SET_LOADING_PROJECTS', loading: false })
  }, [])

  // ── Fetch status ───────────────────────────────────────────────────────────
  const fetchStatus = useCallback(async () => {
    if (!window.electronAPI?.sendCommand) return
    try {
      const response = await window.electronAPI.sendCommand('agent:status') as Record<string, unknown>
      if (response && response.status === 'ready') {
        dispatch({ type: 'SET_AGENT_STATUS', status: response as unknown as AgentStatus })
      } else if (response && response.success && response.data) {
        dispatch({ type: 'SET_AGENT_STATUS', status: response.data as AgentStatus })
      }
    } catch (e) {
      console.error('Failed to fetch status:', e)
    }
  }, [])

  // ── Load project by ID ────────────────────────────────────────────────────
  const loadProjectById = useCallback(async (projectId: string): Promise<boolean> => {
    const api = window.electronAPI
    if (!api?.sendCommand) return false
    try {
      console.log('[Load] Restoring project:', projectId)
      dispatch({ type: 'SET_PHASE_DATA', data: {} })
      dispatch({ type: 'SET_CLAIMS_PREVIEW', claims: null })
      dispatch({ type: 'SET_ORIGINAL_THESIS', thesis: '' })

      const [claimsRes, v1Res, thesisRes, thesisAnalysisRes, searchRes] = await Promise.all([
        api.sendCommand('vault:read', { projectId, filePath: '01_active_draft/claims_final.json' }),
        api.sendCommand('vault:read', { projectId, filePath: '01_active_draft/claims_v1.json' }),
        api.sendCommand('vault:read', { projectId, filePath: '00_input/thesis.md' }),
        api.sendCommand('vault:read', { projectId, filePath: '02_analysis/thesis_analysis.json' }),
        api.sendCommand('vault:read', { projectId, filePath: '02_analysis/search_results.json' })
      ])

      const validationRes = await Promise.all([1,2,3,4,5,6,7].map(i =>
        api.sendCommand('vault:read', { projectId, filePath: `03_validation/strike_${i}_report.json` })
      ))

      const getContent = (res: unknown): string | null => {
        if (!res || typeof res !== 'object') return null
        const r = res as Record<string, unknown>
        const data = r.data as Record<string, unknown> | undefined
        let content = data?.content ?? r.content
        if (!content) return null
        if (typeof content === 'object') {
          return JSON.stringify(content)
        }
        return String(content)
      }

      const claimsContent = getContent(claimsRes)
      if (claimsContent) dispatch({ type: 'SET_CLAIMS_PREVIEW', claims: claimsContent })

      const newPhaseData: PhaseData = {}
      const v1Content = getContent(v1Res)
      if (v1Content) newPhaseData.claimsV1 = v1Content

      const thesisContent = getContent(thesisAnalysisRes)
      if (thesisContent) {
        try {
          let content = thesisContent.trim()
          if (content.startsWith('```')) {
            content = content.replace(/^```\w*\n/, '').replace(/\n```\s*$/, '')
          }
          const raw = JSON.parse(content)
          const analysisData = raw.data || raw
          newPhaseData.thesis = {
            problem: analysisData.problem_being_solved || analysisData.problem || '',
            domain: analysisData.technical_domain || analysisData.domain || '',
            components: analysisData.key_components || analysisData.components || [],
            novelAspects: analysisData.novel_aspects || analysisData.novelAspects || [],
            priorArtAreas: analysisData.potential_prior_art_areas || analysisData.priorArtAreas || []
          }
        } catch (err) {
          console.error('[Load] Failed to parse thesis_analysis:', err)
        }
      }

      const searchContent = getContent(searchRes)
      if (searchContent) {
        try {
          const searchData = JSON.parse(searchContent)
          const summary = searchData.summary?.sourceCounts || {}
          newPhaseData.searchResults = {
            total: searchData.summary?.totalResults || (searchData.web?.length || 0) + (searchData.academic?.length || 0) + (searchData.patents?.length || 0),
            web: summary.web ?? searchData.web?.length ?? 0,
            academic: summary.academic ?? searchData.academic?.length ?? 0,
            patents: summary.patents ?? searchData.patents?.length ?? 0,
            topThreats: []
          }
        } catch (err) {
          console.error('[Load] Failed to parse search_results:', err)
        }
      }

      const validationHistory: PhaseData['validationHistory'] = []
      for (let i = 0; i < validationRes.length; i++) {
        const res = validationRes[i]
        const strikeContent = getContent(res)
        if (strikeContent) {
          try {
            const strike = JSON.parse(strikeContent)
            const verdict = strike.overallVerdict || strike.verdict || 'FLAGGED'
            let criticism = strike.criticism || ''
            let references: ValidationReference[] = strike.references || []
            if (strike.claimAnalysis && Array.isArray(strike.claimAnalysis)) {
              const issues = strike.claimAnalysis
                .filter((c: { verdict: string }) => c.verdict === 'FLAGGED')
                .map((c: { claimNumber: number; rejectionType: string }) => `Claim ${c.claimNumber}: §${c.rejectionType} rejection`)
              criticism = issues.join('; ')
              const refSet = new Set<string>()
              strike.claimAnalysis.forEach((c: { priorArtMapping?: Record<string, { reference: string; quote: string }> }) => {
                if (c.priorArtMapping) {
                  Object.entries(c.priorArtMapping).forEach(([element, mapping]) => {
                    if (!refSet.has(mapping.reference)) {
                      refSet.add(mapping.reference)
                      references.push({ reference: mapping.reference, element, quote: mapping.quote })
                    }
                  })
                }
              })
            }
            validationHistory.push({
              strike: i + 1, verdict,
              angle: strike.angle || STRIKE_ANGLES[i + 1] || 'Unknown',
              criticism, changes: strike.changes || strike.recommendations || '', references
            })
          } catch (err) {
            console.error(`[Load] Failed to parse strike ${i + 1}:`, err)
          }
        }
      }
      if (validationHistory.length > 0) newPhaseData.validationHistory = validationHistory

      dispatch({ type: 'SET_PHASE_DATA', data: newPhaseData })

      const thesisMdContent = getContent(thesisRes)
      if (thesisMdContent) {
        dispatch({ type: 'SET_ORIGINAL_THESIS', thesis: thesisMdContent })
      } else if (newPhaseData.thesis?.problem) {
        dispatch({ type: 'SET_ORIGINAL_THESIS', thesis: newPhaseData.thesis.problem })
      }

      dispatch({ type: 'SET_COMPLETED_PROJECT_ID', id: projectId })
      const hasValidation = validationHistory.length > 0
      const hasClaims = !!claimsContent || !!v1Content
      dispatch({ type: 'SET_PHASE', phase: hasValidation && hasClaims ? 'COMPLETED' : 'LOADING' })
      dispatch({ type: 'SET_EXPANDED_SECTIONS', sections: new Set(['thesis', 'analysis', 'priorart', 'validation']) })
      dispatch({ type: 'SET_RESULTS_TAB', tab: 'progress' })
      console.log('[Load] Project restored:', projectId)
      return true
    } catch (e) {
      console.error('[Load] Failed to restore project:', e)
      return false
    }
  }, [])

  // ── Save settings ──────────────────────────────────────────────────────────
  const saveSettings = useCallback(async () => {
    if (!window.electronAPI) return
    const response = await window.electronAPI.sendCommand('config:set', {
      anthropicKey: state.anthropicKey || undefined,
      perplexityKey: state.perplexityKey || undefined,
      geminiKey: state.geminiKey || undefined
    })
    if (response && response.success) {
      fetchStatus()
      alert('Settings saved!')
    }
  }, [state.anthropicKey, state.perplexityKey, state.geminiKey, fetchStatus])

  // ── Start kill chain ───────────────────────────────────────────────────────
  const startKillChain = useCallback(async () => {
    if (!state.thesis.trim() || !window.electronAPI) return

    if (!state.agentStatus?.config?.anthropicConfigured) {
      alert('Please configure your Anthropic API key in Settings first!')
      dispatch({ type: 'SET_VIEW', view: 'settings' })
      return
    }

    try {
      dispatch({ type: 'START_KILLCHAIN', thesis: state.thesis.trim(), projectName: state.projectName.trim() || generateProjectName(state.thesis.trim()) })

      const response = await window.electronAPI.sendCommand('killchain:run', {
        thesis: state.thesis.trim(),
        projectName: state.projectName.trim() || generateProjectName(state.thesis.trim())
      })

      if (response && !response.success) {
        dispatch({ type: 'SET_RUNNING', running: false })
        dispatch({ type: 'ADD_EVENT', event: {
          event: 'error',
          data: { message: response.error || 'Unknown error' },
          timestamp: Date.now()
        }})
      }
    } catch (e) {
      console.error('Kill chain error:', e)
      dispatch({ type: 'SET_RUNNING', running: false })
      dispatch({ type: 'ADD_EVENT', event: {
        event: 'error',
        data: { message: String(e) },
        timestamp: Date.now()
      }})
    }
  }, [state.thesis, state.projectName, state.agentStatus])

  // ── Welcome modal handlers ─────────────────────────────────────────────────
  const handleWelcomeClose = useCallback(() => {
    localStorage.setItem('vibepatent_seen_welcome', 'true')
    dispatch({ type: 'SET_WELCOME_MODAL', show: false })
  }, [])

  const handleWelcomeGoToSettings = useCallback(() => {
    localStorage.setItem('vibepatent_seen_welcome', 'true')
    dispatch({ type: 'SET_WELCOME_MODAL', show: false })
    dispatch({ type: 'SET_VIEW', view: 'settings' })
  }, [])

  const loadDemoProject = useCallback(() => {
    dispatch({ type: 'LOAD_DEMO' })
  }, [])

  const exitDemoMode = useCallback(() => {
    dispatch({ type: 'EXIT_DEMO' })
  }, [])

  // ── Event handler registry ─────────────────────────────────────────────────
  // Each handler receives (data, dispatch, fetchProjects) and is keyed by event name.
  // This replaces the large if-chain with a clean lookup map.

  type EventHandler = (data: Record<string, unknown>) => void

  const eventHandlers = useCallback((): Record<string, EventHandler> => ({
    'phase:start': (data) => {
      const phase = (data as { phase?: string }).phase
      if (phase) dispatch({ type: 'SET_PHASE', phase })
    },

    'phase:complete': (data) => {
      const phase = (data as { phase?: string }).phase
      if (!phase) return
      console.log('[App] Phase complete:', phase)

      dispatch({ type: 'MERGE_PHASE_DATA', merger: (prev) => {
        const updated = { ...prev }
        if (phase === 'THESIS_INTAKE' && data.analysis) {
          updated.thesis = data.analysis as ThesisAnalysis
        }
        if (phase === 'KILL_QUERY_GENERATION' && data.queries) {
          updated.killQueries = data.queries as PhaseData['killQueries']
        }
        if (phase === 'SEARCH_EXECUTION' && data.results) {
          updated.searchResults = data.results as PhaseData['searchResults']
        }
        if (phase === 'THREAT_ANALYSIS' && data.threats) {
          updated.threatMatrix = data.threats as PhaseData['threatMatrix']
        }
        if (phase === 'CLAIM_DRAFTING' && data.claims) {
          updated.claimsV1 = JSON.stringify(data.claims)
        }
        return updated
      }})
    },

    'draft:start': (data) => {
      const d = data as { version: number; maxDrafts: number }
      dispatch({ type: 'UPDATE_PHASE_DATA', update: { currentDraft: d.version } })
    },

    'draft:complete': (data) => {
      const d = data as { version: number; signal: Signal; strikesCompleted: number; pivotReason?: string }
      dispatch({ type: 'MERGE_PHASE_DATA', merger: (prev) => {
        const newDraft: DraftEvolution = {
          version: d.version, strikes: [], finalSignal: d.signal, pivotReason: d.pivotReason || null
        }
        return {
          ...prev,
          evolution: {
            ...prev.evolution,
            drafts: [...(prev.evolution?.drafts || []), newDraft],
            totalStrikes: prev.evolution?.totalStrikes || 0,
            pivots: d.pivotReason ? (prev.evolution?.pivots || 0) + 1 : (prev.evolution?.pivots || 0)
          }
        }
      }})
    },

    'draft:pivot': (data) => {
      const d = data as { fromVersion: number; toVersion: number; reason: string }
      console.log('[App] Draft pivot:', d.fromVersion, '->', d.toVersion, 'Reason:', d.reason)
    },

    'strike:start': (data) => {
      const d = data as { draft: number; strike: number; retry: number; maxStrikes: number }
      dispatch({ type: 'UPDATE_PHASE_DATA', update: { currentDraft: d.draft, currentStrike: d.strike } })
    },

    'strike:complete': (data) => {
      const d = data as {
        draft: number; strike: number; retry: number;
        signal: Signal; criticism: string; references?: ValidationReference[]
      }
      dispatch({ type: 'MERGE_PHASE_DATA', merger: (prev) => ({
        ...prev,
        validationHistory: [
          ...(prev.validationHistory || []),
          {
            strike: d.strike,
            verdict: d.signal,
            angle: STRIKE_ANGLES[d.strike] || 'Unknown',
            criticism: d.criticism || '',
            changes: `Draft v${d.draft}, Attempt ${d.retry + 1}`,
            references: d.references || []
          }
        ]
      })})
    },

    'deeperSearch:start': (data) => {
      const d = data as { draft: number; strike: number; claimsCount: number }
      console.log('[App] Deeper search started for', d.claimsCount, 'claims')
    },

    'deeperSearch:complete': (data) => {
      const d = data as { draft: number; strike: number; result: { total: number; upgradedToRed: number; confirmedGreen: number } }
      console.log('[App] Deeper search complete:', d.result)
    },

    'validation:complete': (data) => {
      const d = data as {
        finalVerdict: FinalVerdict
        evolution: { totalDrafts: number; totalStrikes: number; pivots: number }
      }
      dispatch({ type: 'MERGE_PHASE_DATA', merger: (prev) => ({
        ...prev,
        finalVerdict: d.finalVerdict,
        evolution: {
          ...prev.evolution,
          drafts: prev.evolution?.drafts || [],
          totalStrikes: d.evolution.totalStrikes,
          pivots: d.evolution.pivots
        }
      })})
    },

    'validation:strike:complete': (data) => {
      const strike = data as {
        strike: number; criticism?: string; changes?: string; verdict?: string;
        angle?: string; references?: { reference: string; element: string; quote: string }[]
      }
      dispatch({ type: 'MERGE_PHASE_DATA', merger: (prev) => ({
        ...prev,
        validationHistory: [
          ...(prev.validationHistory || []),
          {
            strike: strike.strike,
            verdict: strike.verdict || 'FLAGGED',
            angle: strike.angle || STRIKE_ANGLES[strike.strike] || 'Unknown',
            criticism: strike.criticism || '',
            changes: strike.changes || '',
            references: strike.references || []
          }
        ]
      })})
    },

    'session:completed': (data) => {
      dispatch({ type: 'SET_RUNNING', running: false })
      dispatch({ type: 'SET_PHASE', phase: 'COMPLETED' })
      const projId = (data as { projectId?: string })?.projectId
      if (projId && window.electronAPI) {
        dispatch({ type: 'SET_COMPLETED_PROJECT_ID', id: projId })
        const api = window.electronAPI
        Promise.all([
          api.sendCommand('vault:read', { projectId: projId, filePath: '01_active_draft/claims_final.json' }),
          api.sendCommand('vault:read', { projectId: projId, filePath: '01_active_draft/claims_v1.json' })
        ]).then(([finalRes, v1Res]) => {
          const finalData = finalRes?.data as { content?: string } | undefined
          if (finalRes?.success && finalData?.content) {
            dispatch({ type: 'SET_CLAIMS_PREVIEW', claims: finalData.content })
            dispatch({ type: 'UPDATE_PHASE_DATA', update: { claimsFinal: finalData.content } })
          }
          const v1Data = v1Res?.data as { content?: string } | undefined
          if (v1Res?.success && v1Data?.content) {
            dispatch({ type: 'UPDATE_PHASE_DATA', update: { claimsV1: v1Data.content } })
          }
          dispatch({ type: 'SET_RESULTS_TAB', tab: 'claims' })
        })
        fetchProjects()
      }
    },

    'session:error': () => {
      dispatch({ type: 'SET_RUNNING', running: false })
    },

    'session:paused': () => {
      dispatch({ type: 'SET_RUNNING', running: false })
    },

    'session:resuming': () => {
      dispatch({ type: 'SET_RUNNING', running: true })
    },

    'usage:update': (data) => {
      dispatch({ type: 'SET_API_USAGE', usage: data as unknown as ApiUsage })
    }
  }), [dispatch, fetchProjects])

  // ── Agent event listener ───────────────────────────────────────────────────
  useEffect(() => {
    if (!window.electronAPI?.onAgentEvent) {
      console.warn('[App] electronAPI not ready yet')
      return
    }

    const handlers = eventHandlers()

    const cleanup = window.electronAPI.onAgentEvent((raw: unknown) => {
      try {
        if (!raw || typeof raw !== 'object') return

        const msg = raw as Record<string, unknown>

        if ('id' in msg && 'result' in msg) return

        let e: WorkflowEvent | null = null

        if (msg.type === 'event' && msg.event && typeof msg.event === 'object') {
          const eventObj = msg.event as Record<string, unknown>
          if (eventObj.event && typeof eventObj.event === 'string') {
            e = {
              event: eventObj.event,
              data: eventObj.data as Record<string, unknown> || {},
              timestamp: (eventObj.timestamp as number) || Date.now()
            }
          }
        } else if (msg.event && typeof msg.event === 'string') {
          e = {
            event: msg.event,
            data: (msg.data as Record<string, unknown>) || {},
            timestamp: (msg.timestamp as number) || Date.now()
          }
        }

        if (!e || !e.event) return

        dispatch({ type: 'ADD_EVENT', event: e })

        const handler = handlers[e.event]
        if (handler && e.data) {
          handler(e.data as Record<string, unknown>)
        }
      } catch (err) {
        console.error('[App] Error handling event:', err)
      }
    })
    return cleanup
  }, [eventHandlers])

  // ── Auto-scroll event log ──────────────────────────────────────────────────
  useEffect(() => {
    if (eventLogRef.current) {
      eventLogRef.current.scrollTop = eventLogRef.current.scrollHeight
    }
  }, [state.events])

  // ── Periodic status + initial project fetch ────────────────────────────────
  useEffect(() => {
    fetchStatus()
    fetchProjects()
    const interval = setInterval(fetchStatus, 3000)
    return () => clearInterval(interval)
  }, [fetchStatus, fetchProjects])

  const contextValue: AppContextValue = {
    state,
    dispatch,
    fetchProjects,
    fetchStatus,
    loadProjectById,
    saveSettings,
    startKillChain,
    handleWelcomeClose,
    handleWelcomeGoToSettings,
    loadDemoProject,
    exitDemoMode
  }

  return (
    <AppContext.Provider value={contextValue}>
      {children}
    </AppContext.Provider>
  )
}

// ── Hook ─────────────────────────────────────────────────────────────────────

export function useApp() {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used within AppProvider')
  return ctx
}

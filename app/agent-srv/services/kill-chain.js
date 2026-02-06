/**
 * Kill Chain - Main Patent Drafting Workflow
 *
 * Orchestrates the full patent generation process:
 * 1. THESIS_INTAKE -> Analyze user's invention
 * 2. KILL_QUERY_GENERATION -> Generate adversarial search queries
 * 3. SEARCH_EXECUTION -> Triple-tap search (Web, Academic, Patents)
 * 4. THREAT_ANALYSIS -> Analyze prior art threats
 * 5. CLAIM_DRAFTING -> Generate patent claims
 * 6. VALIDATION_LOOP -> 7-strike adversarial validation
 * 7. DOCUMENT_COMPILATION -> Final assembly
 */

const { StateMachine, WorkflowState } = require('./state-machine')
const { VaultService } = require('./vault')
const { OrchestratorAgent } = require('./orchestrator')
const { Investigator } = require('./investigator')
const { Architect } = require('./architect')
const { Examiner, Signal } = require('./examiner')
const { GeminiService } = require('./gemini')
const Anthropic = require('@anthropic-ai/sdk').default
const { withRetry } = require('./retry')

// Helper to extract JSON from markdown code blocks
function extractJSON(text) {
  if (!text) return text
  // Remove ```json ... ``` or ``` ... ``` wrappers
  const match = text.match(/```(?:json)?\s*([\s\S]*?)```/)
  if (match) {
    return match[1].trim()
  }
  return text.trim()
}

class KillChain {
  constructor(config = {}) {
    this.vault = new VaultService()
    this.stateMachine = new StateMachine()

    // Initialize agents (will be configured when API key is set)
    this.orchestrator = null
    this.investigator = new Investigator()
    this.architect = null
    this.examiner = null
    this.gemini = new GeminiService()

    // Current context
    this.projectId = null
    this.sessionId = null
    this.thesis = null
    this.currentClaims = null

    // Cancellation and pause flags
    this.isCancelled = false
    this.isPaused = false

    // Configurable limits (can be overridden via configure)
    this.limits = {
      maxDrafts: 10,
      maxStrikes: 7,
      maxRetriesPerStrike: 3,
      maxCostUSD: null // null = no limit
    }

    // API usage tracking
    this.apiUsage = {
      anthropic: { calls: 0, inputTokens: 0, outputTokens: 0 },
      perplexity: { calls: 0, queries: 0 }
    }

    // Event emitter for UI updates
    this.onEvent = config.onEvent || (() => {})
  }

  /**
   * Initialize the kill chain
   */
  async init() {
    await this.vault.init()
    this.stateMachine.init()
    console.log('[KillChain] Initialized')
    return { success: true }
  }

  /**
   * Configure API keys
   */
  configure(config) {
    if (config.anthropicKey) {
      this.anthropicKey = config.anthropicKey
      this.orchestrator = new OrchestratorAgent(config.anthropicKey)
      this.architect = new Architect(config.anthropicKey)
      this.examiner = new Examiner(config.anthropicKey)
    }
    if (config.perplexityKey) {
      this.investigator.configure({ perplexityKey: config.perplexityKey })
    }
    if (config.geminiKey) {
      this.gemini.configure(config.geminiKey)
    }

    // Configure limits if provided
    if (config.limits) {
      if (config.limits.maxDrafts) this.limits.maxDrafts = config.limits.maxDrafts
      if (config.limits.maxStrikes) this.limits.maxStrikes = config.limits.maxStrikes
      if (config.limits.maxRetriesPerStrike) this.limits.maxRetriesPerStrike = config.limits.maxRetriesPerStrike
      if (config.limits.maxCostUSD !== undefined) this.limits.maxCostUSD = config.limits.maxCostUSD
    }

    console.log('[KillChain] Configured with API keys:',
      config.anthropicKey ? 'Anthropic' : '',
      config.perplexityKey ? 'Perplexity' : '',
      config.geminiKey ? 'Gemini' : ''
    )
    return { success: true }
  }

  /**
   * Cancel the current running session
   */
  cancel() {
    console.log('[KillChain] Cancellation requested')
    this.isCancelled = true
    this.isPaused = false
    this._emit('session:cancelling', { message: 'Cancellation in progress...' })
    return { success: true }
  }

  /**
   * Pause the current running session (graceful pause at next checkpoint)
   */
  pause() {
    if (!this.sessionId) {
      return { success: false, error: 'No active session to pause' }
    }
    if (this.isPaused) {
      return { success: false, error: 'Session is already paused' }
    }
    console.log('[KillChain] Pause requested')
    this.isPaused = true
    this._emit('session:pausing', {
      message: 'Pausing at next checkpoint...',
      projectId: this.projectId,
      sessionId: this.sessionId
    })
    return { success: true, message: 'Pause requested - will pause at next checkpoint' }
  }

  /**
   * Resume a paused session
   */
  async resume() {
    if (!this.projectId) {
      return { success: false, error: 'No project to resume' }
    }

    console.log('[KillChain] Resume requested for project:', this.projectId)

    // Reset flags
    this.isPaused = false
    this.isCancelled = false

    // Get current state from manifest
    const projectResult = await this.vault.getProject(this.projectId)
    if (!projectResult.success) {
      return { success: false, error: 'Failed to load project: ' + projectResult.error }
    }

    const manifest = projectResult.project
    const currentPhase = manifest.currentPhase

    this._emit('session:resuming', {
      projectId: this.projectId,
      fromPhase: currentPhase,
      message: `Resuming from ${currentPhase}...`
    })

    // Determine which phase to resume from
    try {
      return await this._resumeFromPhase(currentPhase)
    } catch (error) {
      if (error.message === 'CANCELLED') {
        return { success: false, error: 'Cancelled by user', cancelled: true }
      }
      if (error.message === 'PAUSED') {
        return { success: true, paused: true, message: 'Session paused' }
      }
      this._emit('session:error', { error: error.message })
      return { success: false, error: error.message }
    }
  }

  /**
   * Resume workflow from a specific phase
   */
  async _resumeFromPhase(fromPhase) {
    // Load existing data from vault
    const loadFile = async (path) => {
      const result = await this.vault.readFile(this.projectId, path)
      if (result.success && result.data?.content) {
        try {
          return JSON.parse(result.data.content)
        } catch {
          return result.data.content
        }
      }
      return null
    }

    // Determine starting point and load necessary data
    switch (fromPhase) {
      case 'THESIS_INTAKE':
      case WorkflowState.THESIS_INTAKE:
        // Start from beginning
        return await this.run(this.thesis, null)

      case 'KILL_QUERY_GENERATION':
      case WorkflowState.KILL_QUERY_GENERATION: {
        const analysis = await loadFile('02_analysis/thesis_analysis.json')
        if (!analysis) return { success: false, error: 'Missing thesis analysis data' }
        return await this._continueFromKillQueries(analysis)
      }

      case 'SEARCH_EXECUTION':
      case WorkflowState.SEARCH_EXECUTION: {
        const queries = await loadFile('02_analysis/kill_queries.json')
        if (!queries) return { success: false, error: 'Missing kill queries data' }
        return await this._continueFromSearch(queries)
      }

      case 'THREAT_ANALYSIS':
      case WorkflowState.THREAT_ANALYSIS: {
        const searchResults = await loadFile('02_analysis/search_results.json')
        if (!searchResults) return { success: false, error: 'Missing search results data' }
        return await this._continueFromThreatAnalysis(searchResults)
      }

      case 'CLAIM_DRAFTING':
      case WorkflowState.CLAIM_DRAFTING: {
        const threatMatrix = await loadFile('02_analysis/threat_matrix.json')
        if (!threatMatrix) return { success: false, error: 'Missing threat matrix data' }
        return await this._continueFromClaimDrafting(threatMatrix)
      }

      case 'VALIDATION_LOOP':
      case WorkflowState.VALIDATION_LOOP: {
        const claims = await loadFile('01_active_draft/claims_v1.json')
        const searchResults = await loadFile('02_analysis/search_results.json')
        if (!claims) return { success: false, error: 'Missing claims data' }
        return await this._continueFromValidation(claims, searchResults)
      }

      case 'DOCUMENT_COMPILATION':
      case WorkflowState.DOCUMENT_COMPILATION: {
        const finalClaims = await loadFile('01_active_draft/claims_final.json') ||
                           await loadFile('01_active_draft/claims_v1.json')
        if (!finalClaims) return { success: false, error: 'Missing claims data' }
        return await this._continueFromDocCompilation(finalClaims)
      }

      case 'COMPLETED':
        return { success: true, message: 'Project already completed' }

      default:
        return { success: false, error: `Unknown phase: ${fromPhase}` }
    }
  }

  // Continue methods for each phase
  async _continueFromKillQueries(analysis) {
    this._checkCancelledOrPaused()
    this._emit('phase:start', { phase: 'KILL_QUERY_GENERATION' })
    const killQueries = await this._generateKillQueries(analysis)
    if (!killQueries.success) throw new Error(killQueries.error)
    this._emit('phase:complete', { phase: 'KILL_QUERY_GENERATION', queries: killQueries.data })
    return await this._continueFromSearch(killQueries.data)
  }

  async _continueFromSearch(killQueries) {
    this._checkCancelledOrPaused()
    await this._transition(WorkflowState.SEARCH_EXECUTION)
    this._emit('phase:start', { phase: 'SEARCH_EXECUTION' })
    const searchResults = await this._executeSearch(killQueries)
    if (!searchResults.success) throw new Error(searchResults.error)
    this._emit('phase:complete', { phase: 'SEARCH_EXECUTION', results: searchResults.data?.summary })
    return await this._continueFromThreatAnalysis(searchResults.data)
  }

  async _continueFromThreatAnalysis(searchResults) {
    this._checkCancelledOrPaused()
    await this._transition(WorkflowState.THREAT_ANALYSIS)
    this._emit('phase:start', { phase: 'THREAT_ANALYSIS' })
    const threatMatrix = await this._analyzeThreatMatrix(searchResults)
    if (!threatMatrix.success) throw new Error(threatMatrix.error)
    this._emit('phase:complete', { phase: 'THREAT_ANALYSIS', threats: threatMatrix.data })
    return await this._continueFromClaimDrafting(threatMatrix.data)
  }

  async _continueFromClaimDrafting(threatMatrix) {
    this._checkCancelledOrPaused()
    await this._transition(WorkflowState.CLAIM_DRAFTING)
    this._emit('phase:start', { phase: 'CLAIM_DRAFTING' })
    const claims = await this._draftClaims(threatMatrix)
    if (!claims.success) throw new Error(claims.error)
    this._emit('phase:complete', { phase: 'CLAIM_DRAFTING', claims: claims.data })

    // Load search results for validation
    const searchResults = await this.vault.readFile(this.projectId, '02_analysis/search_results.json')
    let priorArt = null
    if (searchResults.success && searchResults.data?.content) {
      try { priorArt = JSON.parse(searchResults.data.content) } catch {}
    }
    return await this._continueFromValidation(claims.data, priorArt)
  }

  async _continueFromValidation(claims, priorArt) {
    this._checkCancelledOrPaused()
    await this._transition(WorkflowState.VALIDATION_LOOP)
    this._emit('phase:start', { phase: 'VALIDATION_LOOP' })
    const validatedClaims = await this._runValidationLoop(claims, priorArt)
    if (!validatedClaims.success) throw new Error(validatedClaims.error)
    this._emit('phase:complete', { phase: 'VALIDATION_LOOP' })
    return await this._continueFromDocCompilation(validatedClaims.data)
  }

  async _continueFromDocCompilation(claims) {
    this._checkCancelledOrPaused()
    await this._transition(WorkflowState.DOCUMENT_COMPILATION)
    this._emit('phase:start', { phase: 'DOCUMENT_COMPILATION' })
    const document = await this._compileDocument(claims)
    if (!document.success) throw new Error(document.error)
    this._emit('phase:complete', { phase: 'DOCUMENT_COMPILATION' })

    // Mark completed
    await this._transition(WorkflowState.COMPLETED)
    await this.vault.updateManifest(this.projectId, {
      status: 'completed',
      currentPhase: 'COMPLETED',
      apiUsage: this.apiUsage
    })
    this._emit('session:completed', {
      projectId: this.projectId,
      sessionId: this.sessionId
    })

    return { success: true, projectId: this.projectId, document: document.data }
  }

  /**
   * Check if cancelled or paused and throw if so
   */
  _checkCancelledOrPaused() {
    if (this.isCancelled) {
      throw new Error('CANCELLED')
    }
    if (this.isPaused) {
      // Save state before pausing
      this._emit('session:paused', {
        projectId: this.projectId,
        sessionId: this.sessionId,
        message: 'Session paused'
      })
      throw new Error('PAUSED')
    }
  }

  /**
   * Check if cancelled and throw if so
   */
  _checkCancelled() {
    if (this.isCancelled) {
      throw new Error('CANCELLED')
    }
    // Also check pause for graceful pause
    if (this.isPaused) {
      this._emit('session:paused', {
        projectId: this.projectId,
        sessionId: this.sessionId,
        message: 'Session paused'
      })
      throw new Error('PAUSED')
    }
  }

  /**
   * Load a paused/incomplete project for resumption
   */
  async loadProject(projectId) {
    const projectResult = await this.vault.getProject(projectId)
    if (!projectResult.success) {
      return { success: false, error: 'Project not found' }
    }

    // Load thesis
    const thesisResult = await this.vault.readFile(projectId, '00_input/thesis.md')
    if (thesisResult.success && thesisResult.data?.content) {
      this.thesis = thesisResult.data.content
    }

    this.projectId = projectId
    this.isPaused = false
    this.isCancelled = false

    console.log('[KillChain] Loaded project:', projectId, 'at phase:', projectResult.project.currentPhase)

    return {
      success: true,
      projectId,
      currentPhase: projectResult.project.currentPhase,
      status: projectResult.project.status
    }
  }

  /**
   * Get current status including running state
   */
  getRunningStatus() {
    return {
      isRunning: this.sessionId !== null && !this.isCancelled && !this.isPaused,
      isPaused: this.isPaused,
      projectId: this.projectId,
      sessionId: this.sessionId,
      limits: this.limits,
      apiUsage: this.apiUsage
    }
  }

  /**
   * Generate a short, catchy project name from thesis using Haiku (fast & cheap)
   */
  async _generateProjectName(thesis) {
    if (!this.anthropicKey) {
      // Fallback: extract first 2-3 words
      const words = thesis.split(/\s+/).slice(0, 3).join(' ')
      return words.length > 30 ? words.slice(0, 30) : words
    }

    try {
      const client = new Anthropic({ apiKey: this.anthropicKey })
      const response = await withRetry(
        () => client.messages.create({
          model: 'claude-3-haiku-20240307',
          max_tokens: 50,
          messages: [{
            role: 'user',
            content: `Generate a short, catchy project name (2-4 words, max 30 chars) for this invention:\n\n"${thesis.slice(0, 500)}"\n\nRespond with ONLY the project name, nothing else.`
          }]
        }),
        { label: 'KillChain.generateName' }
      )

      const name = response.content[0]?.text?.trim() || ''
      // Clean up: remove quotes, limit length
      const cleanName = name.replace(/^["']|["']$/g, '').slice(0, 30)
      console.log('[KillChain] Generated project name:', cleanName)
      return cleanName || 'New Patent'
    } catch (err) {
      console.error('[KillChain] Failed to generate name:', err.message)
      // Fallback
      const words = thesis.split(/\s+/).slice(0, 3).join(' ')
      return words.length > 30 ? words.slice(0, 30) : words
    }
  }

  /**
   * Start a new patent drafting session
   */
  async startSession(thesis, projectName) {
    // Reset cancellation flag
    this.isCancelled = false

    // Generate project name from thesis if not provided
    const finalName = projectName || await this._generateProjectName(thesis)

    this._emit('session:starting', { projectName: finalName })

    // Create project in vault
    const projectResult = await this.vault.createProject(finalName)
    if (!projectResult.success) {
      return projectResult
    }

    this.projectId = projectResult.projectId
    this.thesis = thesis

    // Create session in state machine
    const sessionResult = this.stateMachine.createSession(this.projectId, finalName)
    if (!sessionResult.success) {
      return sessionResult
    }

    this.sessionId = sessionResult.sessionId

    // Save thesis
    await this.vault.saveThesis(this.projectId, thesis)
    await this._log('Session started')

    this._emit('session:started', {
      projectId: this.projectId,
      sessionId: this.sessionId,
      state: WorkflowState.THESIS_INTAKE
    })

    return {
      success: true,
      projectId: this.projectId,
      sessionId: this.sessionId,
      state: WorkflowState.THESIS_INTAKE
    }
  }

  /**
   * Run the full kill chain workflow
   */
  async run(thesis, projectName) {
    // Start session
    const startResult = await this.startSession(thesis, projectName)
    if (!startResult.success) {
      return startResult
    }

    // Track current phase for pause/resume
    let currentPhase = 'THESIS_INTAKE'

    try {
      // Phase 1: Analyze thesis
      this._checkCancelled()
      currentPhase = 'THESIS_INTAKE'
      this._emit('phase:start', { phase: 'THESIS_INTAKE' })
      const analysis = await this._analyzeThesis()
      if (!analysis.success) throw new Error(analysis.error)
      this._emit('phase:complete', { phase: 'THESIS_INTAKE', analysis: analysis.data })
      await this.vault.updateManifest(this.projectId, { currentPhase: 'THESIS_INTAKE', status: 'in_progress' })

      // Phase 2: Generate kill queries
      this._checkCancelled()
      currentPhase = 'KILL_QUERY_GENERATION'
      await this._transition(WorkflowState.KILL_QUERY_GENERATION)
      this._emit('phase:start', { phase: 'KILL_QUERY_GENERATION' })
      const killQueries = await this._generateKillQueries(analysis.data)
      if (!killQueries.success) throw new Error(killQueries.error)
      this._emit('phase:complete', { phase: 'KILL_QUERY_GENERATION', queries: killQueries.data })
      await this.vault.updateManifest(this.projectId, { currentPhase: 'KILL_QUERY_GENERATION', status: 'in_progress' })

      // Phase 3: Execute search
      this._checkCancelled()
      currentPhase = 'SEARCH_EXECUTION'
      await this._transition(WorkflowState.SEARCH_EXECUTION)
      this._emit('phase:start', { phase: 'SEARCH_EXECUTION' })
      const searchResults = await this._executeSearch(killQueries.data)
      if (!searchResults.success) throw new Error(searchResults.error)
      // Summarize search results for UI
      const webResults = searchResults.data?.web || []
      const academicResults = searchResults.data?.academic || []
      const patentResults = searchResults.data?.patents || []

      // Extract actual result items from nested structure
      const allWebItems = webResults.flatMap(r => r.results || [])
      const allAcademicItems = academicResults.flatMap(r => r.results || [])
      const allPatentItems = patentResults.flatMap(r => r.results || [])

      // Get top threats with actual titles (filter out items without meaningful titles)
      const allItems = [...allPatentItems, ...allAcademicItems, ...allWebItems]
      const topThreats = allItems
        .filter(r => r.title && !r.title.startsWith('[Mock]'))
        .slice(0, 3)
        .map(r => r.title)

      const searchSummary = {
        total: searchResults.data?.summary?.totalResults || (webResults.length + academicResults.length + patentResults.length),
        web: webResults.length,
        academic: academicResults.length,
        patents: patentResults.length,
        topThreats
      }
      this._emit('phase:complete', { phase: 'SEARCH_EXECUTION', results: searchSummary })
      await this.vault.updateManifest(this.projectId, { currentPhase: 'SEARCH_EXECUTION', status: 'in_progress' })

      // Phase 4: Analyze threats
      this._checkCancelled()
      currentPhase = 'THREAT_ANALYSIS'
      await this._transition(WorkflowState.THREAT_ANALYSIS)
      this._emit('phase:start', { phase: 'THREAT_ANALYSIS' })
      const threatMatrix = await this._analyzeThreatMatrix(searchResults.data)
      if (!threatMatrix.success) throw new Error(threatMatrix.error)
      this._emit('phase:complete', { phase: 'THREAT_ANALYSIS', threats: threatMatrix.data })
      await this.vault.updateManifest(this.projectId, { currentPhase: 'THREAT_ANALYSIS', status: 'in_progress' })

      // Phase 5: Draft claims
      this._checkCancelled()
      currentPhase = 'CLAIM_DRAFTING'
      await this._transition(WorkflowState.CLAIM_DRAFTING)
      this._emit('phase:start', { phase: 'CLAIM_DRAFTING' })
      const claims = await this._draftClaims(threatMatrix.data)
      if (!claims.success) throw new Error(claims.error)
      this._emit('phase:complete', { phase: 'CLAIM_DRAFTING', claims: claims.data })
      await this.vault.updateManifest(this.projectId, { currentPhase: 'CLAIM_DRAFTING', status: 'in_progress' })

      // Phase 6: Validation loop (7 strikes)
      this._checkCancelled()
      currentPhase = 'VALIDATION_LOOP'
      await this._transition(WorkflowState.VALIDATION_LOOP)
      this._emit('phase:start', { phase: 'VALIDATION_LOOP' })
      const validatedClaims = await this._runValidationLoop(claims.data, searchResults.data)
      if (!validatedClaims.success) throw new Error(validatedClaims.error)
      this._emit('phase:complete', { phase: 'VALIDATION_LOOP' })
      await this.vault.updateManifest(this.projectId, { currentPhase: 'VALIDATION_LOOP', status: 'in_progress' })

      // Phase 7: Compile document
      this._checkCancelled()
      currentPhase = 'DOCUMENT_COMPILATION'
      await this._transition(WorkflowState.DOCUMENT_COMPILATION)
      this._emit('phase:start', { phase: 'DOCUMENT_COMPILATION' })
      const document = await this._compileDocument(validatedClaims.data)
      if (!document.success) throw new Error(document.error)
      this._emit('phase:complete', { phase: 'DOCUMENT_COMPILATION' })
      await this.vault.updateManifest(this.projectId, { currentPhase: 'DOCUMENT_COMPILATION', status: 'in_progress' })

      // Mark completed
      await this._transition(WorkflowState.COMPLETED)
      // Update manifest with completion status
      await this.vault.updateManifest(this.projectId, {
        status: 'completed',
        currentPhase: 'COMPLETED',
        apiUsage: this.apiUsage
      })
      this._emit('session:completed', {
        projectId: this.projectId,
        sessionId: this.sessionId
      })

      return {
        success: true,
        projectId: this.projectId,
        sessionId: this.sessionId,
        document: document.data
      }

    } catch (error) {
      console.error('[KillChain] Error:', error)

      // Handle pause specially
      if (error.message === 'PAUSED') {
        console.log('[KillChain] Session paused at phase:', currentPhase)
        this._emit('session:paused', {
          message: 'Session paused by user',
          projectId: this.projectId,
          phase: currentPhase
        })
        await this.vault.updateManifest(this.projectId, {
          status: 'paused',
          pausedAt: new Date().toISOString()
        })
        // Keep state for resume - don't reset sessionId
        this.isPaused = false // Reset flag so resume works
        return { success: true, paused: true, phase: currentPhase, projectId: this.projectId }
      }

      // Handle cancellation specially
      if (error.message === 'CANCELLED') {
        this._emit('session:cancelled', {
          message: 'Session cancelled by user',
          projectId: this.projectId
        })
        await this.vault.updateManifest(this.projectId, {
          status: 'cancelled',
          cancelledAt: new Date().toISOString()
        })
        // Reset state
        this.sessionId = null
        this.isCancelled = false
        return { success: false, error: 'Cancelled by user', cancelled: true }
      }

      // Handle cost limit exceeded
      if (error.message === 'COST_LIMIT_EXCEEDED') {
        const cost = this._estimateTotalCost()
        this._emit('session:costLimitExceeded', {
          message: `Cost limit exceeded ($${cost.toFixed(2)} > $${this.limits.maxCostUSD})`,
          projectId: this.projectId
        })
        await this.vault.updateManifest(this.projectId, {
          status: 'paused',
          pauseReason: 'cost_limit_exceeded',
          estimatedCost: cost.toFixed(4),
          pausedAt: new Date().toISOString()
        })
        return { success: false, error: `Cost limit exceeded ($${cost.toFixed(2)})`, costLimitExceeded: true }
      }

      this.stateMachine.setError(this.sessionId, error.message)
      this._emit('session:error', { error: error.message })
      return { success: false, error: error.message }
    }
  }

  /**
   * Run a single step of the workflow
   */
  async step() {
    const { session } = this.stateMachine.getSession(this.sessionId)
    if (!session) {
      return { success: false, error: 'No active session' }
    }

    const currentState = session.current_state

    switch (currentState) {
      case WorkflowState.THESIS_INTAKE:
        return await this._analyzeThesis()

      case WorkflowState.KILL_QUERY_GENERATION:
        const analysis = await this._getFromVault('thesis_analysis.json')
        return await this._generateKillQueries(analysis)

      case WorkflowState.SEARCH_EXECUTION:
        const queries = await this._getFromVault('kill_queries.json')
        return await this._executeSearch(queries)

      case WorkflowState.THREAT_ANALYSIS:
        const searchResults = await this._getFromVault('search_results.json')
        return await this._analyzeThreatMatrix(searchResults)

      case WorkflowState.CLAIM_DRAFTING:
        const threats = await this._getFromVault('threat_matrix.json')
        return await this._draftClaims(threats)

      case WorkflowState.VALIDATION_LOOP:
        const claims = await this._getFromVault('claims_v1.json')
        const priorArt = await this._getFromVault('search_results.json')
        return await this._runValidationLoop(claims, priorArt)

      case WorkflowState.DOCUMENT_COMPILATION:
        const finalClaims = await this._getFromVault('claims_final.json')
        return await this._compileDocument(finalClaims)

      default:
        return { success: false, error: `Unknown state: ${currentState}` }
    }
  }

  // === PHASE IMPLEMENTATIONS ===

  async _analyzeThesis() {
    await this._log('Analyzing thesis...')

    if (this.orchestrator) {
      const result = await this.orchestrator.analyzeThesis(this.thesis)
      // Reset conversation to prevent unbounded history growth
      this.orchestrator.resetConversation()
      if (result.success) {
        await this.vault.writeFile(
          this.projectId,
          '02_analysis/thesis_analysis.json',
          result.message
        )
        // Normalize field names for UI (Claude returns various formats)
        const raw = JSON.parse(extractJSON(result.message))
        const src = raw.data || raw
        const normalized = {
          problem: src.problem || src['Problem Being Solved'] || src.problem_being_solved || src.problem_statement || '',
          domain: src.domain || src['Technical Domain'] || src.technical_domain || '',
          components: src.components || src['Key Components'] || src.key_components || [],
          novelAspects: src.novelAspects || src['Novel Aspects'] || src.novel_aspects || [],
          priorArtAreas: src.priorArtAreas || src['Potential Prior Art Areas'] || src.potential_prior_art_areas || []
        }
        return { success: true, data: normalized }
      }
      return result
    }

    // Mock analysis
    const mockAnalysis = {
      problem: 'Extracted from thesis',
      domain: 'Technology',
      components: ['component1', 'component2'],
      novelAspects: ['novel aspect'],
      priorArtAreas: ['area1', 'area2'],
      _mock: true
    }

    await this.vault.writeFile(
      this.projectId,
      '02_analysis/thesis_analysis.json',
      JSON.stringify(mockAnalysis, null, 2)
    )

    return { success: true, data: mockAnalysis }
  }

  async _generateKillQueries(analysis) {
    await this._log('Generating kill queries...')

    if (this.examiner) {
      // Pass both analysis and thesis for comprehensive kill query generation
      const result = await this.examiner.generateKillQueries(analysis, this.thesis)
      this._trackAnthropicUsage(result.usage)
      if (result.success) {
        await this.vault.saveKillQueries(this.projectId, result.examination)
        return { success: true, data: result.examination }
      }
      return result
    }

    // Mock queries
    const mockQueries = {
      web_queries: [{ query_text: 'mock query', type: 'exact_match', rationale: 'test' }],
      academic_queries: [{ query_text: 'mock academic', type: 'synonym', rationale: 'test' }],
      patent_queries: [{ query_text: 'mock patent', type: 'component', rationale: 'test' }],
      _mock: true
    }

    await this.vault.saveKillQueries(this.projectId, mockQueries)
    return { success: true, data: mockQueries }
  }

  async _executeSearch(killQueries) {
    await this._log('Executing triple-tap search...')

    // Count queries for Perplexity tracking
    const queryCount = (killQueries.web_queries?.length || 0) +
                       (killQueries.academic_queries?.length || 0)
    if (queryCount > 0) {
      this._trackPerplexityUsage(queryCount)
    }

    const results = await this.investigator.tripleTapSearch(killQueries)

    await this.vault.writeFile(
      this.projectId,
      '02_analysis/search_results.json',
      JSON.stringify(results, null, 2)
    )

    this._emit('search:complete', { summary: results.summary })
    return { success: true, data: results }
  }

  async _analyzeThreatMatrix(searchResults) {
    await this._log('Analyzing threat matrix...')

    // Try Gemini first (large context, cheaper for big corpus)
    if (this.gemini.isConfigured()) {
      await this._log('Using Gemini for threat analysis (large context)...')
      const geminiResult = await this.gemini.analyzeThreatMatrix(this.thesis, searchResults)
      if (geminiResult.success) {
        await this.vault.saveThreatMatrix(this.projectId, geminiResult.data)
        return { success: true, data: geminiResult.data }
      }
      await this._log('Gemini analysis failed, falling back to Claude...')
    }

    // Fallback to Claude via Orchestrator
    if (this.orchestrator) {
      const result = await this.orchestrator.analyzeThreatMatrix(this.thesis, searchResults)
      // Reset conversation to prevent unbounded history growth
      this.orchestrator.resetConversation()
      if (result.success) {
        await this.vault.saveThreatMatrix(this.projectId, JSON.parse(extractJSON(result.message)))
        return { success: true, data: JSON.parse(extractJSON(result.message)) }
      }
    }

    // Final fallback: local analysis
    const analysis = this.investigator.analyzeResults(searchResults)
    await this.vault.saveThreatMatrix(this.projectId, analysis)
    return { success: true, data: analysis }
  }

  async _draftClaims(threatMatrix) {
    await this._log('Drafting claims...')

    if (this.architect) {
      const result = await this.architect.draftClaims(this.thesis, threatMatrix)
      this._trackAnthropicUsage(result.usage)
      if (result.success) {
        this.currentClaims = result.claims
        await this.vault.saveClaims(this.projectId, result.claims, 1)
        return { success: true, data: result.claims }
      }
      return result
    }

    // Mock claims
    const mockClaims = {
      independentClaims: [{ claimNumber: 1, preamble: 'A method', transition: 'comprising', body: ['step 1'] }],
      dependentClaims: [],
      claimCount: { independent: 1, dependent: 0, total: 1 },
      _mock: true
    }

    this.currentClaims = mockClaims
    await this.vault.saveClaims(this.projectId, mockClaims, 1)
    return { success: true, data: mockClaims }
  }

  /**
   * Run the validation loop per Protocol Convergence Plan:
   * - Outer loop: Draft versions (v1 → vN, max 10)
   * - Inner loop: 7 strikes on each draft version
   * - All 7 strikes must pass GREEN_LIGHT for draft to be approved
   * - RED_LIGHT on any strike → pivot to new draft
   * - YELLOW_LIGHT → refine and retry same strike
   */
  async _runValidationLoop(claims, priorArt) {
    await this._log('Starting Protocol Convergence validation loop...')

    // Use configurable limits
    const MAX_DRAFTS = this.limits.maxDrafts
    const MAX_STRIKES = this.limits.maxStrikes
    const MAX_RETRIES_PER_STRIKE = this.limits.maxRetriesPerStrike

    let currentClaims = claims
    let draftVersion = 1
    let finalVerdict = null

    // Evolution tracking for UI
    const evolution = {
      drafts: [],
      totalStrikes: 0,
      pivots: 0
    }

    this._emit('validation:start', { maxDrafts: MAX_DRAFTS, maxStrikes: MAX_STRIKES, limits: this.limits })

    // === OUTER LOOP: Draft Versions ===
    while (draftVersion <= MAX_DRAFTS) {
      // Check for cancellation at start of each draft
      this._checkCancelled()

      await this._log(`=== Draft v${draftVersion} ===`)
      this._emit('draft:start', { version: draftVersion, maxDrafts: MAX_DRAFTS })

      const draftResult = {
        version: draftVersion,
        strikes: [],
        finalSignal: null,
        pivotReason: null
      }

      let allStrikesPassed = true
      let needsPivot = false
      let pivotReason = null

      // === INNER LOOP: 7 Strikes on current draft ===
      for (let strike = 1; strike <= MAX_STRIKES; strike++) {
        let strikeRetries = 0
        let strikeSignal = null

        // Retry loop for YELLOW_LIGHT
        while (strikeRetries < MAX_RETRIES_PER_STRIKE) {
          // Check for cancellation before each strike
          this._checkCancelled()

          evolution.totalStrikes++
          this._emit('strike:start', {
            draft: draftVersion,
            strike,
            retry: strikeRetries,
            maxStrikes: MAX_STRIKES
          })

          await this._log(`Strike ${strike}/7 (attempt ${strikeRetries + 1})`)

          // Examine claims
          let examination
          if (this.examiner) {
            const result = await this.examiner.examine(currentClaims, priorArt, strike)
            this._trackAnthropicUsage(result.usage)
            examination = this.examiner.normalizeExamination(result.examination)
          } else {
            // Mock examination with signals
            examination = {
              overallSignal: strike < 5 ? Signal.YELLOW_LIGHT : Signal.GREEN_LIGHT,
              claimAnalysis: [],
              _mock: true
            }
          }

          strikeSignal = examination.overallSignal || Signal.YELLOW_LIGHT

          // Save validation report
          await this.vault.saveValidationReport(this.projectId, strike, {
            ...examination,
            draftVersion,
            attempt: strikeRetries + 1
          })

          // Extract data for UI
          const criticismSummary = this._extractCriticismSummary(examination)
          const citedReferences = this._extractCitedReferences(examination)

          this._emit('strike:complete', {
            draft: draftVersion,
            strike,
            retry: strikeRetries,
            signal: strikeSignal,
            criticism: criticismSummary,
            references: citedReferences.slice(0, 5)
          })

          // Record strike result
          draftResult.strikes.push({
            strike,
            attempt: strikeRetries + 1,
            signal: strikeSignal,
            criticism: criticismSummary
          })

          // === SIGNAL HANDLING ===
          if (strikeSignal === Signal.GREEN_LIGHT) {
            await this._log(`Strike ${strike}: GREEN_LIGHT ✓`)
            break // Move to next strike
          }

          if (strikeSignal === Signal.RED_LIGHT) {
            await this._log(`Strike ${strike}: RED_LIGHT ✗ - Pivot required`)
            needsPivot = true
            pivotReason = criticismSummary || `Fatal prior art conflict at strike ${strike}`
            allStrikesPassed = false
            break // Exit strike retry loop
          }

          if (strikeSignal === Signal.YELLOW_LIGHT) {
            await this._log(`Strike ${strike}: YELLOW_LIGHT - "Не верю" deeper search...`)
            strikeRetries++

            // === "НЕ ВЕРЮ" DEEPER SEARCH ===
            // Before refining, dig deeper to confirm if it's truly yellow or should be red
            const yellowClaims = examination.claimAnalysis?.filter(c =>
              c.signal === Signal.YELLOW_LIGHT
            ) || []

            if (yellowClaims.length > 0) {
              this._emit('deeperSearch:start', {
                draft: draftVersion,
                strike,
                claimsCount: yellowClaims.length
              })

              const deeperResult = await this.investigator.batchDeeperSearch(yellowClaims)

              this._emit('deeperSearch:complete', {
                draft: draftVersion,
                strike,
                result: deeperResult.summary
              })

              // Check if deeper search upgraded any to RED
              if (deeperResult.summary.upgradedToRed > 0) {
                await this._log(`Deeper search upgraded ${deeperResult.summary.upgradedToRed} claims to RED_LIGHT`)
                // Upgrade overall signal to RED_LIGHT
                strikeSignal = Signal.RED_LIGHT
                needsPivot = true
                pivotReason = `Deeper search found fatal prior art for ${deeperResult.summary.upgradedToRed} claims`
                allStrikesPassed = false
                break
              }

              // If deeper search confirmed GREEN, we can proceed more confidently
              if (deeperResult.summary.confirmedGreen === yellowClaims.length) {
                await this._log(`Deeper search confirmed all YELLOW claims as GREEN`)
                strikeSignal = Signal.GREEN_LIGHT
                break // Move to next strike
              }
            }

            // Refine claims for retry
            if (this.architect && strikeRetries < MAX_RETRIES_PER_STRIKE) {
              const refined = await this.architect.refineClaims(currentClaims, examination, strike)
              this._trackAnthropicUsage(refined.usage)
              if (refined.success) {
                currentClaims = refined.claims
                this._emit('claims:refined', {
                  draft: draftVersion,
                  strike,
                  retry: strikeRetries
                })
              }
            }
          }
        }

        // If we exhausted retries on YELLOW_LIGHT, treat as pivot needed
        if (strikeSignal === Signal.YELLOW_LIGHT && strikeRetries >= MAX_RETRIES_PER_STRIKE) {
          await this._log(`Strike ${strike}: Exhausted retries - Pivot required`)
          needsPivot = true
          pivotReason = `Could not resolve YELLOW_LIGHT after ${MAX_RETRIES_PER_STRIKE} attempts on strike ${strike}`
          allStrikesPassed = false
        }

        // Exit strikes loop if pivot needed
        if (needsPivot) break
      }

      // === DRAFT RESULT ===
      draftResult.finalSignal = allStrikesPassed ? Signal.GREEN_LIGHT :
                                needsPivot ? Signal.RED_LIGHT : Signal.YELLOW_LIGHT
      draftResult.pivotReason = pivotReason
      evolution.drafts.push(draftResult)

      // Save draft version
      await this.vault.saveClaims(this.projectId, currentClaims, draftVersion)

      this._emit('draft:complete', {
        version: draftVersion,
        signal: draftResult.finalSignal,
        strikesCompleted: draftResult.strikes.length,
        pivotReason
      })

      // === CHECK IF DRAFT PASSED ALL 7 STRIKES ===
      if (allStrikesPassed) {
        await this._log(`Draft v${draftVersion}: ALL 7 STRIKES PASSED - GREEN_LIGHT`)
        finalVerdict = {
          signal: Signal.GREEN_LIGHT,
          draftVersion,
          message: `Claims validated after ${draftVersion} draft(s) and ${evolution.totalStrikes} total strikes`
        }
        break
      }

      // === PIVOT TO NEW DRAFT ===
      if (needsPivot) {
        evolution.pivots++
        await this._log(`Pivoting to draft v${draftVersion + 1}...`)

        if (this.architect) {
          // Use architect to pivot claims (significant rewrite based on feedback)
          const pivoted = await this.architect.pivotClaims ?
            await this.architect.pivotClaims(currentClaims, pivotReason, this.thesis) :
            await this.architect.refineClaims(currentClaims, { pivotReason, overallSignal: Signal.RED_LIGHT }, draftVersion)

          this._trackAnthropicUsage(pivoted.usage)
          if (pivoted.success) {
            currentClaims = pivoted.claims
          }
        }

        this._emit('draft:pivot', {
          fromVersion: draftVersion,
          toVersion: draftVersion + 1,
          reason: pivotReason
        })
      }

      draftVersion++
    }

    // === FINAL VERDICT ===
    if (!finalVerdict) {
      finalVerdict = {
        signal: Signal.RED_LIGHT,
        draftVersion,
        message: `Could not achieve GREEN_LIGHT after ${MAX_DRAFTS} drafts. Human review required.`
      }
      this._emit('validation:humanReview', { evolution, finalVerdict })
    }

    // Save final claims and evolution
    await this.vault.writeFile(
      this.projectId,
      '01_active_draft/claims_final.json',
      JSON.stringify(currentClaims, null, 2)
    )

    await this.vault.writeFile(
      this.projectId,
      '02_analysis/validation_evolution.json',
      JSON.stringify(evolution, null, 2)
    )

    this._emit('validation:complete', {
      finalVerdict,
      evolution: {
        totalDrafts: draftVersion,
        totalStrikes: evolution.totalStrikes,
        pivots: evolution.pivots
      }
    })

    return {
      success: finalVerdict.signal === Signal.GREEN_LIGHT,
      data: currentClaims,
      finalVerdict,
      evolution
    }
  }

  /**
   * Extract criticism summary from examination for UI
   */
  _extractCriticismSummary(examination) {
    if (!examination?.claimAnalysis) return ''
    return examination.claimAnalysis
      .slice(0, 2)
      .map(c => c.rationale || c.criticism || c.issue || '')
      .filter(Boolean)
      .join('; ') || examination.overallSignal || ''
  }

  /**
   * Extract cited references from examination for UI
   */
  _extractCitedReferences(examination) {
    const references = []
    if (!examination?.claimAnalysis) return references

    for (const claim of examination.claimAnalysis) {
      if (claim.priorArtMapping) {
        for (const [element, mapping] of Object.entries(claim.priorArtMapping)) {
          if (mapping && mapping.reference) {
            references.push({
              reference: mapping.reference,
              element,
              quote: mapping.quote?.slice(0, 100) || ''
            })
          }
        }
      }
    }
    return references
  }

  async _compileDocument(claims) {
    await this._log('Compiling final document...')

    // Generate specification
    let specification = {}
    if (this.architect) {
      const specResult = await this.architect.draftSpecification(claims, this.thesis)
      this._trackAnthropicUsage(specResult.usage)
      if (specResult.success) {
        specification = specResult.claims
      }
    }

    // Generate abstract
    let abstract = {}
    if (this.architect) {
      const abstractResult = await this.architect.draftAbstract(claims, specification)
      this._trackAnthropicUsage(abstractResult.usage)
      if (abstractResult.success) {
        abstract = abstractResult.claims
      }
    }

    const document = {
      projectId: this.projectId,
      sessionId: this.sessionId,
      generatedAt: new Date().toISOString(),
      claims,
      specification,
      abstract,
      status: 'ready_for_review'
    }

    await this.vault.writeFile(
      this.projectId,
      '04_submission/ppa_draft.json',
      JSON.stringify(document, null, 2)
    )

    return { success: true, data: document }
  }

  // === HELPERS ===

  async _transition(newState) {
    return this.stateMachine.transition(this.sessionId, newState)
  }

  async _log(message) {
    if (this.projectId) {
      await this.vault.appendLog(this.projectId, message)
    }
    console.log(`[KillChain] ${message}`)
  }

  async _getFromVault(filename) {
    const result = await this.vault.readFile(this.projectId, `02_analysis/${filename}`)
    if (result.success) {
      try {
        return JSON.parse(result.content)
      } catch {
        return result.content
      }
    }
    return null
  }

  _emit(event, data) {
    this.onEvent({ event, data, timestamp: Date.now() })
  }

  /**
   * Track API usage from a response and enforce cost limits
   */
  _trackAnthropicUsage(usage) {
    if (usage) {
      this.apiUsage.anthropic.calls++
      this.apiUsage.anthropic.inputTokens += usage.inputTokens || 0
      this.apiUsage.anthropic.outputTokens += usage.outputTokens || 0
      this._emitUsageUpdate()
      this._checkCostLimit()
    }
  }

  _trackPerplexityUsage(queryCount) {
    this.apiUsage.perplexity.calls++
    this.apiUsage.perplexity.queries += queryCount || 1
    this._emitUsageUpdate()
    this._checkCostLimit()
  }

  /**
   * Check if estimated cost exceeds configured limit and throw if so
   */
  _checkCostLimit() {
    if (this.limits.maxCostUSD === null || this.limits.maxCostUSD === undefined) return
    const cost = this._estimateTotalCost()
    if (cost > this.limits.maxCostUSD) {
      this._emit('session:costLimitExceeded', {
        estimatedCost: cost.toFixed(4),
        limit: this.limits.maxCostUSD
      })
      throw new Error('COST_LIMIT_EXCEEDED')
    }
  }

  /**
   * Calculate estimated total cost
   */
  _estimateTotalCost() {
    const anthropicCost = (
      (this.apiUsage.anthropic.inputTokens / 1000) * 0.003 +
      (this.apiUsage.anthropic.outputTokens / 1000) * 0.015
    )
    const perplexityCost = this.apiUsage.perplexity.queries * 0.03
    return anthropicCost + perplexityCost
  }

  _emitUsageUpdate() {
    // Estimate costs (2026 pricing)
    // Claude Sonnet 4: $3/1M input, $15/1M output
    const anthropicCost = (
      (this.apiUsage.anthropic.inputTokens / 1000) * 0.003 +
      (this.apiUsage.anthropic.outputTokens / 1000) * 0.015
    )
    // Perplexity Sonar: ~$0.02-0.05 per search query (tokens + request fee)
    const perplexityCost = this.apiUsage.perplexity.queries * 0.03

    this._emit('usage:update', {
      anthropic: {
        ...this.apiUsage.anthropic,
        estimatedCost: anthropicCost.toFixed(4)
      },
      perplexity: {
        ...this.apiUsage.perplexity,
        estimatedCost: perplexityCost.toFixed(4)
      },
      totalEstimatedCost: (anthropicCost + perplexityCost).toFixed(4)
    })
  }

  _resetUsage() {
    this.apiUsage = {
      anthropic: { calls: 0, inputTokens: 0, outputTokens: 0 },
      perplexity: { calls: 0, queries: 0 }
    }
  }

  /**
   * Get current status
   */
  getStatus() {
    const session = this.sessionId
      ? this.stateMachine.getSession(this.sessionId)
      : null

    return {
      projectId: this.projectId,
      sessionId: this.sessionId,
      session: session?.session,
      hasOrchestrator: !!this.orchestrator,
      hasArchitect: !!this.architect,
      hasExaminer: !!this.examiner,
      apiUsage: this.apiUsage
    }
  }
}

module.exports = { KillChain, extractJSON }

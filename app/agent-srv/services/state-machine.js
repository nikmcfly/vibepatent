/**
 * StateMachine - Workflow state management with JSON file persistence
 *
 * Manages the patent drafting workflow states and transitions.
 * Persists sessions to JSON files for pause/resume capability.
 * (Using JSON instead of SQLite for Electron compatibility)
 */

const fs = require('fs').promises
const path = require('path')
const os = require('os')
const crypto = require('crypto')

// Workflow states enum
const WorkflowState = {
  THESIS_INTAKE: 'THESIS_INTAKE',
  KILL_QUERY_GENERATION: 'KILL_QUERY_GENERATION',
  SEARCH_EXECUTION: 'SEARCH_EXECUTION',
  THREAT_ANALYSIS: 'THREAT_ANALYSIS',
  CLAIM_DRAFTING: 'CLAIM_DRAFTING',
  VALIDATION_LOOP: 'VALIDATION_LOOP',
  DRAWING_GENERATION: 'DRAWING_GENERATION',
  DOCUMENT_COMPILATION: 'DOCUMENT_COMPILATION',
  COMPLETED: 'COMPLETED',
  PAUSED: 'PAUSED',
  ERROR: 'ERROR'
}

// Valid state transitions
const VALID_TRANSITIONS = {
  [WorkflowState.THESIS_INTAKE]: [WorkflowState.KILL_QUERY_GENERATION, WorkflowState.PAUSED, WorkflowState.ERROR],
  [WorkflowState.KILL_QUERY_GENERATION]: [WorkflowState.SEARCH_EXECUTION, WorkflowState.PAUSED, WorkflowState.ERROR],
  [WorkflowState.SEARCH_EXECUTION]: [WorkflowState.THREAT_ANALYSIS, WorkflowState.PAUSED, WorkflowState.ERROR],
  [WorkflowState.THREAT_ANALYSIS]: [WorkflowState.CLAIM_DRAFTING, WorkflowState.PAUSED, WorkflowState.ERROR],
  [WorkflowState.CLAIM_DRAFTING]: [WorkflowState.VALIDATION_LOOP, WorkflowState.PAUSED, WorkflowState.ERROR],
  [WorkflowState.VALIDATION_LOOP]: [WorkflowState.CLAIM_DRAFTING, WorkflowState.DRAWING_GENERATION, WorkflowState.PAUSED, WorkflowState.ERROR],
  [WorkflowState.DRAWING_GENERATION]: [WorkflowState.DOCUMENT_COMPILATION, WorkflowState.PAUSED, WorkflowState.ERROR],
  [WorkflowState.DOCUMENT_COMPILATION]: [WorkflowState.COMPLETED, WorkflowState.ERROR],
  [WorkflowState.PAUSED]: Object.values(WorkflowState).filter(s => s !== WorkflowState.COMPLETED),
  [WorkflowState.ERROR]: [WorkflowState.THESIS_INTAKE, WorkflowState.PAUSED]
}

class StateMachine {
  constructor(dataPath) {
    const defaultPath = path.join(os.homedir(), 'Documents', 'VibePatent_Vault', '.sessions')
    this.dataPath = dataPath || defaultPath
    this.sessions = {}
    this.initialized = false
  }

  /**
   * Initialize - load existing sessions from disk
   */
  async init() {
    try {
      await fs.mkdir(this.dataPath, { recursive: true })

      // Load existing sessions
      const files = await fs.readdir(this.dataPath)
      for (const file of files) {
        if (file.endsWith('.json')) {
          try {
            const content = await fs.readFile(path.join(this.dataPath, file), 'utf-8')
            const session = JSON.parse(content)
            this.sessions[session.id] = session
          } catch (e) {
            console.error(`[StateMachine] Error loading session ${file}:`, e.message)
          }
        }
      }

      this.initialized = true
      console.log('[StateMachine] Initialized with', Object.keys(this.sessions).length, 'sessions')
      return { success: true, sessionCount: Object.keys(this.sessions).length }
    } catch (error) {
      console.error('[StateMachine] Init error:', error)
      return { success: false, error: error.message }
    }
  }

  /**
   * Save session to disk
   */
  async _saveSession(session) {
    const filePath = path.join(this.dataPath, `${session.id}.json`)
    await fs.writeFile(filePath, JSON.stringify(session, null, 2))
  }

  /**
   * Create a new session
   */
  async createSession(projectId, projectName) {
    const sessionId = `sess_${Date.now()}_${crypto.randomBytes(6).toString('hex')}`
    const now = new Date().toISOString()

    const session = {
      id: sessionId,
      project_id: projectId,
      project_name: projectName,
      current_state: WorkflowState.THESIS_INTAKE,
      validation_strike: 0,
      created_at: now,
      updated_at: now,
      completed_at: null,
      error_message: null,
      history: [
        {
          from_state: null,
          to_state: WorkflowState.THESIS_INTAKE,
          timestamp: now,
          metadata: { event: 'session_created' }
        }
      ],
      memory: {}
    }

    this.sessions[sessionId] = session
    await this._saveSession(session)

    console.log('[StateMachine] Session created:', sessionId)
    return {
      success: true,
      sessionId,
      state: WorkflowState.THESIS_INTAKE
    }
  }

  /**
   * Get session by ID
   */
  getSession(sessionId) {
    const session = this.sessions[sessionId]
    if (!session) {
      return { success: false, error: 'Session not found' }
    }
    return { success: true, session }
  }

  /**
   * Get session by project ID
   */
  getSessionByProject(projectId) {
    const sessions = Object.values(this.sessions)
      .filter(s => s.project_id === projectId)
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))

    if (sessions.length === 0) {
      return { success: false, error: 'No session found for project' }
    }

    return { success: true, session: sessions[0] }
  }

  /**
   * List all sessions
   */
  listSessions(limit = 50) {
    const sessions = Object.values(this.sessions)
      .sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at))
      .slice(0, limit)

    return { success: true, sessions }
  }

  /**
   * Transition to a new state
   */
  async transition(sessionId, newState, metadata = {}) {
    const session = this.sessions[sessionId]
    if (!session) {
      return { success: false, error: 'Session not found' }
    }

    const currentState = session.current_state

    // Validate transition
    if (!this.canTransition(currentState, newState)) {
      return {
        success: false,
        error: `Invalid transition: ${currentState} -> ${newState}`,
        validTransitions: VALID_TRANSITIONS[currentState]
      }
    }

    const now = new Date().toISOString()

    // Update session
    session.current_state = newState
    session.updated_at = now
    if (newState === WorkflowState.COMPLETED) {
      session.completed_at = now
    }

    // Log transition
    session.history.push({
      from_state: currentState,
      to_state: newState,
      timestamp: now,
      metadata
    })

    await this._saveSession(session)

    console.log(`[StateMachine] Transition: ${currentState} -> ${newState}`)
    return {
      success: true,
      previousState: currentState,
      currentState: newState,
      sessionId
    }
  }

  /**
   * Check if transition is valid
   */
  canTransition(fromState, toState) {
    const validNext = VALID_TRANSITIONS[fromState]
    return validNext && validNext.includes(toState)
  }

  /**
   * Increment validation strike counter
   */
  async incrementStrike(sessionId) {
    const session = this.sessions[sessionId]
    if (!session) {
      return { success: false, error: 'Session not found' }
    }

    session.validation_strike += 1
    session.updated_at = new Date().toISOString()
    await this._saveSession(session)

    return { success: true, strike: session.validation_strike }
  }

  /**
   * Set error state
   */
  async setError(sessionId, errorMessage) {
    const session = this.sessions[sessionId]
    if (!session) {
      return { success: false, error: 'Session not found' }
    }

    const previousState = session.current_state
    const now = new Date().toISOString()

    session.current_state = WorkflowState.ERROR
    session.error_message = errorMessage
    session.updated_at = now

    session.history.push({
      from_state: previousState,
      to_state: WorkflowState.ERROR,
      timestamp: now,
      metadata: { error: errorMessage }
    })

    await this._saveSession(session)

    return { success: true, state: WorkflowState.ERROR }
  }

  /**
   * Pause session
   */
  async pause(sessionId) {
    return this.transition(sessionId, WorkflowState.PAUSED, { event: 'user_paused' })
  }

  /**
   * Resume session to previous state
   */
  async resume(sessionId) {
    const session = this.sessions[sessionId]
    if (!session) {
      return { success: false, error: 'Session not found' }
    }

    // Find last non-paused state
    const history = session.history.filter(h => h.to_state !== WorkflowState.PAUSED)
    if (history.length < 2) {
      return { success: false, error: 'No previous state to resume' }
    }

    const lastState = history[history.length - 1].to_state
    return this.transition(sessionId, lastState, { event: 'user_resumed' })
  }

  /**
   * Get state history for session
   */
  getHistory(sessionId) {
    const session = this.sessions[sessionId]
    if (!session) {
      return { success: false, error: 'Session not found' }
    }
    return { success: true, history: session.history }
  }

  /**
   * Store agent memory (key-value)
   */
  async setMemory(sessionId, key, value) {
    const session = this.sessions[sessionId]
    if (!session) {
      return { success: false, error: 'Session not found' }
    }

    session.memory[key] = value
    session.updated_at = new Date().toISOString()
    await this._saveSession(session)

    return { success: true }
  }

  /**
   * Get agent memory
   */
  getMemory(sessionId, key) {
    const session = this.sessions[sessionId]
    if (!session) {
      return { success: false, error: 'Session not found' }
    }

    if (!(key in session.memory)) {
      return { success: false, error: 'Key not found' }
    }

    return { success: true, value: session.memory[key] }
  }

  /**
   * Get all memory for session
   */
  getAllMemory(sessionId) {
    const session = this.sessions[sessionId]
    if (!session) {
      return { success: false, error: 'Session not found' }
    }

    return { success: true, memory: session.memory }
  }

  /**
   * Close (no-op for JSON storage, but kept for API compatibility)
   */
  close() {
    // No-op for JSON storage
  }
}

module.exports = { StateMachine, WorkflowState, VALID_TRANSITIONS }

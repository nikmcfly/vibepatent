import { vi } from 'vitest'
import { createRequire } from 'module'

// Mock fs before requiring state-machine
vi.mock('fs', () => ({
  promises: {
    mkdir: vi.fn().mockResolvedValue(undefined),
    writeFile: vi.fn().mockResolvedValue(undefined),
    readdir: vi.fn().mockResolvedValue([]),
    readFile: vi.fn().mockResolvedValue('{}'),
  }
}))

const require = createRequire(import.meta.url)
const { StateMachine, WorkflowState, VALID_TRANSITIONS } = require('./state-machine')

describe('WorkflowState enum', () => {
  it('has all expected states', () => {
    expect(WorkflowState.THESIS_INTAKE).toBe('THESIS_INTAKE')
    expect(WorkflowState.KILL_QUERY_GENERATION).toBe('KILL_QUERY_GENERATION')
    expect(WorkflowState.SEARCH_EXECUTION).toBe('SEARCH_EXECUTION')
    expect(WorkflowState.THREAT_ANALYSIS).toBe('THREAT_ANALYSIS')
    expect(WorkflowState.CLAIM_DRAFTING).toBe('CLAIM_DRAFTING')
    expect(WorkflowState.VALIDATION_LOOP).toBe('VALIDATION_LOOP')
    expect(WorkflowState.DRAWING_GENERATION).toBe('DRAWING_GENERATION')
    expect(WorkflowState.DOCUMENT_COMPILATION).toBe('DOCUMENT_COMPILATION')
    expect(WorkflowState.COMPLETED).toBe('COMPLETED')
    expect(WorkflowState.PAUSED).toBe('PAUSED')
    expect(WorkflowState.ERROR).toBe('ERROR')
  })
})

describe('canTransition', () => {
  let sm

  beforeEach(() => {
    sm = new StateMachine('/tmp/test-sessions')
  })

  // Valid forward transitions
  it('THESIS_INTAKE -> KILL_QUERY_GENERATION is valid', () => {
    expect(sm.canTransition(WorkflowState.THESIS_INTAKE, WorkflowState.KILL_QUERY_GENERATION)).toBe(true)
  })

  it('KILL_QUERY_GENERATION -> SEARCH_EXECUTION is valid', () => {
    expect(sm.canTransition(WorkflowState.KILL_QUERY_GENERATION, WorkflowState.SEARCH_EXECUTION)).toBe(true)
  })

  it('SEARCH_EXECUTION -> THREAT_ANALYSIS is valid', () => {
    expect(sm.canTransition(WorkflowState.SEARCH_EXECUTION, WorkflowState.THREAT_ANALYSIS)).toBe(true)
  })

  it('THREAT_ANALYSIS -> CLAIM_DRAFTING is valid', () => {
    expect(sm.canTransition(WorkflowState.THREAT_ANALYSIS, WorkflowState.CLAIM_DRAFTING)).toBe(true)
  })

  it('CLAIM_DRAFTING -> VALIDATION_LOOP is valid', () => {
    expect(sm.canTransition(WorkflowState.CLAIM_DRAFTING, WorkflowState.VALIDATION_LOOP)).toBe(true)
  })

  it('VALIDATION_LOOP -> CLAIM_DRAFTING is valid (back-loop for revisions)', () => {
    expect(sm.canTransition(WorkflowState.VALIDATION_LOOP, WorkflowState.CLAIM_DRAFTING)).toBe(true)
  })

  it('VALIDATION_LOOP -> DRAWING_GENERATION is valid', () => {
    expect(sm.canTransition(WorkflowState.VALIDATION_LOOP, WorkflowState.DRAWING_GENERATION)).toBe(true)
  })

  it('DRAWING_GENERATION -> DOCUMENT_COMPILATION is valid', () => {
    expect(sm.canTransition(WorkflowState.DRAWING_GENERATION, WorkflowState.DOCUMENT_COMPILATION)).toBe(true)
  })

  it('DOCUMENT_COMPILATION -> COMPLETED is valid', () => {
    expect(sm.canTransition(WorkflowState.DOCUMENT_COMPILATION, WorkflowState.COMPLETED)).toBe(true)
  })

  // Pause transitions
  it('any active state can pause', () => {
    const pausableStates = [
      WorkflowState.THESIS_INTAKE,
      WorkflowState.KILL_QUERY_GENERATION,
      WorkflowState.SEARCH_EXECUTION,
      WorkflowState.THREAT_ANALYSIS,
      WorkflowState.CLAIM_DRAFTING,
      WorkflowState.VALIDATION_LOOP,
      WorkflowState.DRAWING_GENERATION,
    ]
    for (const state of pausableStates) {
      expect(sm.canTransition(state, WorkflowState.PAUSED)).toBe(true)
    }
  })

  it('DOCUMENT_COMPILATION cannot pause', () => {
    expect(sm.canTransition(WorkflowState.DOCUMENT_COMPILATION, WorkflowState.PAUSED)).toBe(false)
  })

  // Error transitions
  it('any active state can transition to ERROR', () => {
    const states = [
      WorkflowState.THESIS_INTAKE,
      WorkflowState.KILL_QUERY_GENERATION,
      WorkflowState.SEARCH_EXECUTION,
      WorkflowState.THREAT_ANALYSIS,
      WorkflowState.CLAIM_DRAFTING,
      WorkflowState.VALIDATION_LOOP,
      WorkflowState.DRAWING_GENERATION,
    ]
    for (const state of states) {
      expect(sm.canTransition(state, WorkflowState.ERROR)).toBe(true)
    }
  })

  // PAUSED transitions
  it('PAUSED can transition to any state except COMPLETED', () => {
    expect(sm.canTransition(WorkflowState.PAUSED, WorkflowState.THESIS_INTAKE)).toBe(true)
    expect(sm.canTransition(WorkflowState.PAUSED, WorkflowState.CLAIM_DRAFTING)).toBe(true)
    expect(sm.canTransition(WorkflowState.PAUSED, WorkflowState.COMPLETED)).toBe(false)
  })

  // ERROR transitions
  it('ERROR -> THESIS_INTAKE is valid', () => {
    expect(sm.canTransition(WorkflowState.ERROR, WorkflowState.THESIS_INTAKE)).toBe(true)
  })

  it('ERROR -> PAUSED is valid', () => {
    expect(sm.canTransition(WorkflowState.ERROR, WorkflowState.PAUSED)).toBe(true)
  })

  it('ERROR -> CLAIM_DRAFTING is invalid', () => {
    expect(sm.canTransition(WorkflowState.ERROR, WorkflowState.CLAIM_DRAFTING)).toBe(false)
  })

  // Invalid transitions
  it('THESIS_INTAKE -> COMPLETED is invalid (skips phases)', () => {
    expect(sm.canTransition(WorkflowState.THESIS_INTAKE, WorkflowState.COMPLETED)).toBe(false)
  })

  it('THESIS_INTAKE -> THESIS_INTAKE is invalid (no self-transition)', () => {
    expect(sm.canTransition(WorkflowState.THESIS_INTAKE, WorkflowState.THESIS_INTAKE)).toBe(false)
  })

  it('COMPLETED has no valid transitions', () => {
    const allStates = Object.values(WorkflowState)
    for (const state of allStates) {
      expect(sm.canTransition(WorkflowState.COMPLETED, state)).toBeFalsy()
    }
  })

  it('undefined state returns falsy', () => {
    expect(sm.canTransition(undefined, WorkflowState.THESIS_INTAKE)).toBeFalsy()
  })
})

describe('Session CRUD', () => {
  let sm

  beforeEach(async () => {
    sm = new StateMachine('/tmp/test-sessions')
    await sm.init()
  })

  it('createSession returns success with session ID', async () => {
    const result = await sm.createSession('proj-1', 'Test Project')
    expect(result.success).toBe(true)
    expect(result.sessionId).toMatch(/^sess_\d+_[a-f0-9]{12}$/)
    expect(result.state).toBe(WorkflowState.THESIS_INTAKE)
  })

  it('createSession sets initial state to THESIS_INTAKE', async () => {
    const result = await sm.createSession('proj-1', 'Test')
    const session = sm.getSession(result.sessionId)
    expect(session.success).toBe(true)
    expect(session.session.current_state).toBe(WorkflowState.THESIS_INTAKE)
  })

  it('createSession initializes empty memory', async () => {
    const result = await sm.createSession('proj-1', 'Test')
    const session = sm.getSession(result.sessionId)
    expect(session.session.memory).toEqual({})
  })

  it('createSession records initial history entry', async () => {
    const result = await sm.createSession('proj-1', 'Test')
    const session = sm.getSession(result.sessionId)
    expect(session.session.history).toHaveLength(1)
    expect(session.session.history[0].from_state).toBeNull()
    expect(session.session.history[0].to_state).toBe(WorkflowState.THESIS_INTAKE)
  })

  it('getSession returns error for missing session', () => {
    const result = sm.getSession('nonexistent')
    expect(result.success).toBe(false)
    expect(result.error).toBe('Session not found')
  })

  it('getSessionByProject returns a matching session', async () => {
    const first = await sm.createSession('proj-1', 'First')
    const second = await sm.createSession('proj-1', 'Second')
    const result = sm.getSessionByProject('proj-1')
    expect(result.success).toBe(true)
    expect([first.sessionId, second.sessionId]).toContain(result.session.id)
  })

  it('getSessionByProject returns error when no sessions match', () => {
    const result = sm.getSessionByProject('nonexistent')
    expect(result.success).toBe(false)
  })

  it('listSessions returns created sessions', async () => {
    const before = sm.listSessions().sessions.length
    await sm.createSession('proj-1', 'First')
    await sm.createSession('proj-2', 'Second')
    const result = sm.listSessions()
    expect(result.success).toBe(true)
    expect(result.sessions).toHaveLength(before + 2)
  })

  it('listSessions respects limit', async () => {
    await sm.createSession('proj-1', 'A')
    await sm.createSession('proj-2', 'B')
    await sm.createSession('proj-3', 'C')
    const result = sm.listSessions(2)
    expect(result.sessions.length).toBeLessThanOrEqual(2)
  })
})

describe('transition', () => {
  let sm, sessionId

  beforeEach(async () => {
    sm = new StateMachine('/tmp/test-sessions')
    await sm.init()
    const result = await sm.createSession('proj-1', 'Test')
    sessionId = result.sessionId
  })

  it('valid transition updates current_state', async () => {
    const result = await sm.transition(sessionId, WorkflowState.KILL_QUERY_GENERATION)
    expect(result.success).toBe(true)
    expect(result.currentState).toBe(WorkflowState.KILL_QUERY_GENERATION)
    expect(result.previousState).toBe(WorkflowState.THESIS_INTAKE)
  })

  it('valid transition appends to history', async () => {
    await sm.transition(sessionId, WorkflowState.KILL_QUERY_GENERATION)
    const session = sm.getSession(sessionId).session
    expect(session.history).toHaveLength(2) // initial + transition
    expect(session.history[1].to_state).toBe(WorkflowState.KILL_QUERY_GENERATION)
  })

  it('invalid transition returns error', async () => {
    const result = await sm.transition(sessionId, WorkflowState.COMPLETED)
    expect(result.success).toBe(false)
    expect(result.error).toContain('Invalid transition')
    expect(result.validTransitions).toBeDefined()
  })

  it('transition to COMPLETED sets completed_at', async () => {
    // Walk through all states to reach COMPLETED
    await sm.transition(sessionId, WorkflowState.KILL_QUERY_GENERATION)
    await sm.transition(sessionId, WorkflowState.SEARCH_EXECUTION)
    await sm.transition(sessionId, WorkflowState.THREAT_ANALYSIS)
    await sm.transition(sessionId, WorkflowState.CLAIM_DRAFTING)
    await sm.transition(sessionId, WorkflowState.VALIDATION_LOOP)
    await sm.transition(sessionId, WorkflowState.DRAWING_GENERATION)
    await sm.transition(sessionId, WorkflowState.DOCUMENT_COMPILATION)
    await sm.transition(sessionId, WorkflowState.COMPLETED)

    const session = sm.getSession(sessionId).session
    expect(session.completed_at).not.toBeNull()
  })

  it('transition on missing session returns error', async () => {
    const result = await sm.transition('nonexistent', WorkflowState.COMPLETED)
    expect(result.success).toBe(false)
    expect(result.error).toBe('Session not found')
  })
})

describe('incrementStrike and setError', () => {
  let sm, sessionId

  beforeEach(async () => {
    sm = new StateMachine('/tmp/test-sessions')
    await sm.init()
    const result = await sm.createSession('proj-1', 'Test')
    sessionId = result.sessionId
  })

  it('incrementStrike increments the counter', async () => {
    const r1 = await sm.incrementStrike(sessionId)
    expect(r1.success).toBe(true)
    expect(r1.strike).toBe(1)

    const r2 = await sm.incrementStrike(sessionId)
    expect(r2.strike).toBe(2)
  })

  it('incrementStrike on missing session returns error', async () => {
    const result = await sm.incrementStrike('nonexistent')
    expect(result.success).toBe(false)
  })

  it('setError transitions to ERROR state', async () => {
    const result = await sm.setError(sessionId, 'Something broke')
    expect(result.success).toBe(true)
    expect(result.state).toBe(WorkflowState.ERROR)

    const session = sm.getSession(sessionId).session
    expect(session.error_message).toBe('Something broke')
  })

  it('setError on missing session returns error', async () => {
    const result = await sm.setError('nonexistent', 'Error')
    expect(result.success).toBe(false)
  })
})

describe('Memory', () => {
  let sm, sessionId

  beforeEach(async () => {
    sm = new StateMachine('/tmp/test-sessions')
    await sm.init()
    const result = await sm.createSession('proj-1', 'Test')
    sessionId = result.sessionId
  })

  it('setMemory stores key-value pair', async () => {
    const result = await sm.setMemory(sessionId, 'thesis', 'My invention')
    expect(result.success).toBe(true)
  })

  it('getMemory retrieves stored value', async () => {
    await sm.setMemory(sessionId, 'thesis', 'My invention')
    const result = sm.getMemory(sessionId, 'thesis')
    expect(result.success).toBe(true)
    expect(result.value).toBe('My invention')
  })

  it('getMemory returns error for missing key', () => {
    const result = sm.getMemory(sessionId, 'nonexistent')
    expect(result.success).toBe(false)
    expect(result.error).toBe('Key not found')
  })

  it('getAllMemory returns entire memory object', async () => {
    await sm.setMemory(sessionId, 'key1', 'value1')
    await sm.setMemory(sessionId, 'key2', 'value2')
    const result = sm.getAllMemory(sessionId)
    expect(result.success).toBe(true)
    expect(result.memory).toEqual({ key1: 'value1', key2: 'value2' })
  })

  it('memory ops on missing session return error', () => {
    expect(sm.getMemory('nonexistent', 'key').success).toBe(false)
    expect(sm.getAllMemory('nonexistent').success).toBe(false)
  })
})

describe('Pause and Resume', () => {
  let sm, sessionId

  beforeEach(async () => {
    sm = new StateMachine('/tmp/test-sessions')
    await sm.init()
    const result = await sm.createSession('proj-1', 'Test')
    sessionId = result.sessionId
    // Move to a state that can be paused
    await sm.transition(sessionId, WorkflowState.KILL_QUERY_GENERATION)
  })

  it('pause transitions to PAUSED state', async () => {
    const result = await sm.pause(sessionId)
    expect(result.success).toBe(true)
    expect(result.currentState).toBe(WorkflowState.PAUSED)
  })

  it('resume restores last non-PAUSED state', async () => {
    await sm.pause(sessionId)
    const result = await sm.resume(sessionId)
    expect(result.success).toBe(true)
    expect(result.currentState).toBe(WorkflowState.KILL_QUERY_GENERATION)
  })

  it('resume fails on missing session', async () => {
    const result = await sm.resume('nonexistent')
    expect(result.success).toBe(false)
  })
})

describe('getHistory', () => {
  let sm, sessionId

  beforeEach(async () => {
    sm = new StateMachine('/tmp/test-sessions')
    await sm.init()
    const result = await sm.createSession('proj-1', 'Test')
    sessionId = result.sessionId
  })

  it('returns history for existing session', () => {
    const result = sm.getHistory(sessionId)
    expect(result.success).toBe(true)
    expect(result.history).toHaveLength(1) // initial entry
  })

  it('returns error for missing session', () => {
    const result = sm.getHistory('nonexistent')
    expect(result.success).toBe(false)
  })
})

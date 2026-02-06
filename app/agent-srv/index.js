/**
 * VibePatent Agent Sidecar
 *
 * Main entry point for the agent process.
 * Integrates all services: Vault, StateMachine, KillChain, and specialized agents.
 */

const { KillChain } = require('./services/kill-chain')
const { VaultService } = require('./services/vault')
const { StateMachine, WorkflowState } = require('./services/state-machine')
const fs = require('fs')
const path = require('path')
const os = require('os')

console.log('[Agent] Starting VibePatent Agent Sidecar...')
console.log('[Agent] PID:', process.pid)

// Config is now managed by the main process via safeStorage encryption.
// The agent receives decrypted keys in-memory via IPC 'config:keys' messages.
// No plaintext config file is written by the agent process.

// Initialize services
const vault = new VaultService()
const stateMachine = new StateMachine()
let killChain = null

// Config is loaded asynchronously during initialize()
let config = {
  anthropicKey: process.env.ANTHROPIC_API_KEY || null,
  perplexityKey: process.env.PERPLEXITY_API_KEY || null,
  geminiKey: process.env.GEMINI_API_KEY || null
}

// Event handler for UI updates
const eventQueue = []
function handleEvent(event) {
  eventQueue.push(event)
  // Send to main process
  if (process.send) {
    process.send({ type: 'event', event })
  }
}

// Apply API keys to config and configure the kill chain
function applyKeys(keys) {
  if (keys.anthropicKey) config.anthropicKey = keys.anthropicKey
  if (keys.perplexityKey) config.perplexityKey = keys.perplexityKey
  if (keys.geminiKey) config.geminiKey = keys.geminiKey

  if (killChain && config.anthropicKey) {
    killChain.configure({
      anthropicKey: config.anthropicKey,
      perplexityKey: config.perplexityKey,
      geminiKey: config.geminiKey
    })
  }
}

// Initialize on startup
async function initialize() {
  await vault.init()
  stateMachine.init()

  killChain = new KillChain({ onEvent: handleEvent })
  await killChain.init()

  // Keys from env vars (if any) are applied immediately
  if (config.anthropicKey) {
    applyKeys(config)
  }

  console.log('[Agent] All services initialized')
  console.log('[Agent] Vault:', vault.vaultRoot)
  // Decrypted keys will arrive from main process via 'config:keys' IPC message
}

initialize()

// === Input Validation ===
const MAX_THESIS_LENGTH = 50000 // ~50k chars is plenty for an invention description
const PROJECT_ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,50}[a-z0-9]$/

function validateThesis(thesis) {
  if (!thesis || typeof thesis !== 'string') {
    return 'Thesis is required and must be a string'
  }
  const trimmed = thesis.trim()
  if (trimmed.length === 0) {
    return 'Thesis cannot be empty'
  }
  if (trimmed.length > MAX_THESIS_LENGTH) {
    return `Thesis too long (${trimmed.length} chars). Maximum is ${MAX_THESIS_LENGTH} characters`
  }
  return null
}

function validateProjectId(projectId) {
  if (!projectId || typeof projectId !== 'string') {
    return 'projectId is required'
  }
  if (!PROJECT_ID_PATTERN.test(projectId)) {
    return 'Invalid projectId format. Use lowercase alphanumeric characters and hyphens only'
  }
  return null
}

// Command handlers
const handlers = {
  // === Basic Commands ===
  ping: async () => ({ pong: true, timestamp: Date.now(), pid: process.pid }),

  // === Configuration ===
  'config:set': async (payload) => {
    console.log('[Agent] config:set called with:',
      payload.anthropicKey ? 'anthropic key present' : 'no anthropic',
      payload.perplexityKey ? 'perplexity key present' : 'no perplexity',
      payload.geminiKey ? 'gemini key present' : 'no gemini'
    )

    applyKeys(payload)

    // Config persistence is handled by the main process via safeStorage.
    // The renderer calls config:save-secure directly via IPC to main.

    console.log('[Agent] Config updated:',
      config.anthropicKey ? 'Anthropic OK' : 'No Anthropic',
      config.perplexityKey ? 'Perplexity OK' : 'No Perplexity',
      config.geminiKey ? 'Gemini OK' : 'No Gemini'
    )

    return {
      success: true,
      configured: {
        anthropic: !!config.anthropicKey,
        perplexity: !!config.perplexityKey
      }
    }
  },

  'config:get': async () => ({
    success: true,
    config: {
      anthropicConfigured: !!config.anthropicKey,
      perplexityConfigured: !!config.perplexityKey,
      geminiConfigured: !!config.geminiKey,
      vaultPath: vault.vaultRoot
    }
  }),

  'config:test-anthropic': async (payload) => {
    const keyToTest = payload?.key || config.anthropicKey
    if (!keyToTest) {
      return { success: false, error: 'No API key provided' }
    }
    try {
      const response = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': keyToTest,
          'anthropic-version': '2023-06-01'
        },
        body: JSON.stringify({
          model: 'claude-3-haiku-20240307',
          max_tokens: 10,
          messages: [{ role: 'user', content: 'Hi' }]
        })
      })
      if (response.ok) {
        return { success: true, message: 'API key is valid' }
      } else {
        console.error('[Agent] Anthropic test failed:', response.status)
        if (response.status === 401) return { success: false, error: 'Invalid API key' }
        if (response.status === 429) return { success: false, error: 'Rate limited — try again later' }
        return { success: false, error: 'API key validation failed' }
      }
    } catch (error) {
      console.error('[Agent] Anthropic test error:', error.message)
      return { success: false, error: 'Connection failed — check your network' }
    }
  },

  'config:test-perplexity': async (payload) => {
    const keyToTest = payload?.key || config.perplexityKey
    if (!keyToTest) {
      return { success: false, error: 'No API key provided' }
    }
    try {
      const response = await fetch('https://api.perplexity.ai/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${keyToTest}`
        },
        body: JSON.stringify({
          model: 'llama-3.1-sonar-small-128k-online',
          messages: [{ role: 'user', content: 'Hi' }],
          max_tokens: 10
        })
      })
      if (response.ok) {
        return { success: true, message: 'API key is valid' }
      } else {
        console.error('[Agent] Perplexity test failed:', response.status)
        if (response.status === 401) return { success: false, error: 'Invalid API key' }
        if (response.status === 429) return { success: false, error: 'Rate limited — try again later' }
        return { success: false, error: 'API key validation failed' }
      }
    } catch (error) {
      console.error('[Agent] Perplexity test error:', error.message)
      return { success: false, error: 'Connection failed — check your network' }
    }
  },

  'config:test-gemini': async (payload) => {
    const keyToTest = payload?.key || config.geminiKey
    if (!keyToTest) {
      return { success: false, error: 'No API key provided' }
    }
    try {
      const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': keyToTest
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: 'Hi' }] }],
          generationConfig: { maxOutputTokens: 10 }
        })
      })
      if (response.ok) {
        return { success: true, message: 'API key is valid' }
      } else {
        console.error('[Agent] Gemini test failed:', response.status)
        if (response.status === 401 || response.status === 403) return { success: false, error: 'Invalid API key' }
        if (response.status === 429) return { success: false, error: 'Rate limited — try again later' }
        return { success: false, error: 'API key validation failed' }
      }
    } catch (error) {
      console.error('[Agent] Gemini test error:', error.message)
      return { success: false, error: 'Connection failed — check your network' }
    }
  },

  // === Vault Commands ===
  'vault:list': async () => {
    const result = await vault.listProjects()
    console.log('[Agent] vault:list returning', result.projects?.length, 'projects')
    return result
  },

  'vault:get': async (payload) => {
    const err = validateProjectId(payload.projectId)
    if (err) return { success: false, error: err }
    return await vault.getProject(payload.projectId)
  },

  'vault:files': async (payload) => {
    const err = validateProjectId(payload.projectId)
    if (err) return { success: false, error: err }
    // Validate subDir against known subdirectory names
    const ALLOWED_SUBDIRS = ['', '00_input', '01_active_draft', '02_analysis', '03_validation', '04_submission', '99_logs']
    if (payload.subDir && !ALLOWED_SUBDIRS.includes(payload.subDir)) {
      return { success: false, error: 'Invalid subdirectory' }
    }
    return await vault.listFiles(payload.projectId, payload.subDir)
  },

  'vault:read': async (payload) => {
    const err = validateProjectId(payload.projectId)
    if (err) return { success: false, error: err }
    return await vault.readFile(payload.projectId, payload.filePath)
  },

  'vault:export': async (payload) => {
    const { projectId, format } = payload
    const idErr = validateProjectId(projectId)
    if (idErr) {
      return { success: false, error: idErr }
    }
    if (format === 'markdown' || !format) {
      return await vault.exportMarkdown(projectId)
    }
    return { success: false, error: `Unknown format: ${format}` }
  },

  'vault:delete': async (payload) => {
    const { projectId } = payload
    const idErr = validateProjectId(projectId)
    if (idErr) {
      return { success: false, error: idErr }
    }
    return await vault.deleteProject(projectId)
  },

  'vault:rename': async (payload) => {
    const { projectId, newName } = payload
    const idErr = validateProjectId(projectId)
    if (idErr) {
      return { success: false, error: idErr }
    }
    if (!newName || typeof newName !== 'string' || newName.trim().length === 0) {
      return { success: false, error: 'newName is required' }
    }
    return await vault.updateManifest(projectId, { name: newName.trim() })
  },

  // === Session Commands ===
  'session:list': async () => stateMachine.listSessions(),

  'session:get': async (payload) => stateMachine.getSession(payload.sessionId),

  'session:history': async (payload) => stateMachine.getHistory(payload.sessionId),

  // === Kill Chain Commands ===
  'killchain:start': async (payload) => {
    const { thesis, projectName } = payload
    const thesisError = validateThesis(thesis)
    if (thesisError) {
      return { success: false, error: thesisError }
    }

    return await killChain.startSession(thesis.trim(), projectName)
  },

  'killchain:run': async (payload) => {
    const { thesis, projectName } = payload
    const thesisError = validateThesis(thesis)
    if (thesisError) {
      return { success: false, error: thesisError }
    }

    // Run full workflow
    return await killChain.run(thesis.trim(), projectName)
  },

  'killchain:step': async () => {
    if (!killChain.sessionId) {
      return { success: false, error: 'No active session. Start with killchain:start first' }
    }
    return await killChain.step()
  },

  'killchain:status': async () => {
    return {
      success: true,
      status: killChain.getStatus(),
      running: killChain.getRunningStatus()
    }
  },

  'killchain:cancel': async () => {
    console.log('[Agent] Cancel requested')
    return killChain.cancel()
  },

  'killchain:pause': async () => {
    console.log('[Agent] Pause requested')
    return killChain.pause()
  },

  'killchain:resume': async (payload) => {
    console.log('[Agent] Resume requested')
    const { projectId } = payload || {}

    // If projectId provided, load that project first
    if (projectId) {
      const loadResult = await killChain.loadProject(projectId)
      if (!loadResult.success) {
        return loadResult
      }
    }

    return await killChain.resume()
  },

  'killchain:load': async (payload) => {
    const { projectId } = payload
    const idErr = validateProjectId(projectId)
    if (idErr) {
      return { success: false, error: idErr }
    }
    console.log('[Agent] Loading project:', projectId)
    return await killChain.loadProject(projectId)
  },

  'killchain:configure': async (payload) => {
    const { limits } = payload
    if (limits) {
      killChain.configure({ limits })
      console.log('[Agent] Limits configured:', limits)
    }
    return { success: true, limits: killChain.limits }
  },

  'killchain:preview': async (payload) => {
    console.log('[Agent] Preview: starting analysis')
    const { thesis } = payload
    const thesisError = validateThesis(thesis)
    if (thesisError) {
      return { success: false, error: thesisError }
    }
    if (!killChain.orchestrator) {
      console.log('[Agent] Preview: no orchestrator configured')
      return { success: false, error: 'API key not configured' }
    }
    // Analyze thesis without starting a session
    console.log('[Agent] Preview: calling Claude API...')
    const result = await killChain.orchestrator.analyzeThesis(thesis)
    console.log('[Agent] Preview: got result, success=', result.success)
    if (result.success) {
      try {
        const raw = JSON.parse(result.message.replace(/```json\s*|\s*```/g, '').trim())
        console.log('[Agent] Preview: parsed analysis, keys:', Object.keys(raw))

        // Claude may wrap data in orchestrator format { action, reasoning, next_state, data }
        const src = raw.data || raw
        console.log('[Agent] Preview: source keys:', Object.keys(src))

        // Normalize field names (Claude returns various formats)
        const analysis = {
          problem: src.problem || src['Problem Being Solved'] || src.problem_being_solved || src.problem_statement,
          domain: src.domain || src['Technical Domain'] || src.technical_domain,
          components: src.components || src['Key Components'] || src.key_components || [],
          novelAspects: src.novelAspects || src['Novel Aspects'] || src.novel_aspects || [],
          priorArtAreas: src.priorArtAreas || src['Potential Prior Art Areas'] || src.potential_prior_art_areas || []
        }
        console.log('[Agent] Preview: normalized -', JSON.stringify(analysis).slice(0, 200))
        return { success: true, analysis }
      } catch (e) {
        console.log('[Agent] Preview: JSON parse failed, returning raw')
        return { success: true, analysis: { raw: result.message } }
      }
    }
    console.log('[Agent] Preview: failed -', result.error)
    return result
  },

  // === Quick Submit (backwards compatible) ===
  'thesis:submit': async (payload) => {
    const { thesis, projectName } = payload
    const thesisError = validateThesis(thesis)
    if (thesisError) {
      return { success: false, error: thesisError }
    }

    // Start a session but don't run full workflow
    const result = await killChain.startSession(thesis, projectName)

    if (result.success && config.anthropicKey) {
      // Run first step (thesis analysis)
      const analysisResult = await killChain.step()
      return {
        ...result,
        analysis: analysisResult
      }
    }

    return result
  },

  // === Agent Status ===
  'agent:status': async () => {
    const projects = await vault.listProjects()
    const sessions = stateMachine.listSessions(10)

    return {
      status: 'ready',
      pid: process.pid,
      uptime: process.uptime(),
      config: {
        anthropicConfigured: !!config.anthropicKey,
        perplexityConfigured: !!config.perplexityKey,
        geminiConfigured: !!config.geminiKey
      },
      vault: {
        path: vault.vaultRoot,
        projectCount: projects.projects?.length || 0
      },
      sessions: {
        recent: sessions.sessions?.slice(0, 5) || [],
        total: sessions.sessions?.length || 0
      },
      killChain: killChain?.getStatus() || null
    }
  },

  // === Events ===
  'events:get': async () => {
    const events = [...eventQueue]
    eventQueue.length = 0 // Clear queue
    return { success: true, events }
  }
}

// Handle messages from main process
process.on('message', async (message) => {
  const { id, command, payload } = message

  // Handle config:keys from main process (no id, no response needed)
  if (command === 'config:keys' && !id) {
    console.log('[Agent] Received decrypted config keys from main process')
    applyKeys(payload || {})
    return
  }

  // Truncate payload for logging
  const payloadStr = payload ? JSON.stringify(payload) : ''
  const logPayload = payloadStr.length > 100 ? payloadStr.substring(0, 100) + '...' : payloadStr
  console.log('[Agent] Received:', command, logPayload)

  let result

  try {
    const handler = handlers[command]
    if (handler) {
      result = await handler(payload || {})
    } else {
      result = { success: false, error: `Unknown command: ${command}` }
    }
  } catch (error) {
    console.error('[Agent] Error handling command:', command, error)
    // Return sanitized error — don't leak internal details to renderer
    const safeMessage = error.message?.includes('ENOENT') ? 'File not found'
      : error.message?.includes('EACCES') ? 'Permission denied'
      : error.message?.includes('ETIMEDOUT') ? 'Operation timed out'
      : 'An internal error occurred'
    result = { success: false, error: safeMessage }
  }

  process.send({ id, result })
})

// Graceful shutdown
process.on('disconnect', () => {
  console.log('[Agent] Disconnecting...')
  if (stateMachine.db) stateMachine.close()
  process.exit(0)
})

process.on('SIGTERM', () => {
  console.log('[Agent] SIGTERM received')
  if (stateMachine.db) stateMachine.close()
  process.exit(0)
})

console.log('[Agent] Ready. Commands:', Object.keys(handlers).join(', '))

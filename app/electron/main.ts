import { app, BrowserWindow, ipcMain, shell, safeStorage } from 'electron'
import { fork, ChildProcess } from 'child_process'
import path from 'path'
import fs from 'fs'
import os from 'os'

// Enable remote debugging only in development mode
const isDevelopment = !app.isPackaged
const remoteDebuggingPort = process.argv.find(arg => arg.startsWith('--remote-debugging-port='))?.split('=')[1]
  || process.env.REMOTE_DEBUGGING_PORT
if (isDevelopment && remoteDebuggingPort) {
  app.commandLine.appendSwitch('remote-debugging-port', remoteDebuggingPort)
}

// Safe console logging (avoids EPIPE errors when stdout/stderr is closed)
const safeLog = (...args: unknown[]) => {
  if (!process.stdout?.writable) return
  try { console.log(...args) } catch { /* ignore EPIPE */ }
}
const safeError = (...args: unknown[]) => {
  if (!process.stderr?.writable) return
  try { console.error(...args) } catch { /* ignore EPIPE */ }
}

// Global handler for uncaught EPIPE errors
process.on('uncaughtException', (err) => {
  if (err.message?.includes('EPIPE')) return // Ignore EPIPE
  // For other errors, log to stderr if possible
  if (process.stderr?.writable) {
    console.error('[Main] Uncaught exception:', err)
  }
})
process.stdout?.on('error', () => {})
process.stderr?.on('error', () => {})

let mainWindow: BrowserWindow | null = null
let agentProcess: ChildProcess | null = null

// Path resolution for different environments
const isDev = isDevelopment
const AGENT_PATH = isDev
  ? path.join(__dirname, '../agent-srv/index.js')
  : path.join(process.resourcesPath, 'agent-srv/index.js')

// Vault root for path validation
const VAULT_ROOT = path.join(os.homedir(), 'Documents', 'VibePatent_Vault')

// === Secure Config Storage ===
const CONFIG_FILE = path.join(os.homedir(), '.vibepatent_config.json')

function encryptValue(plainText: string): string {
  if (safeStorage.isEncryptionAvailable()) {
    const buffer = safeStorage.encryptString(plainText)
    return buffer.toString('base64')
  }
  // Fallback: plaintext (logged as warning on startup)
  return plainText
}

function decryptValue(encrypted: string): string {
  if (safeStorage.isEncryptionAvailable()) {
    try {
      const buffer = Buffer.from(encrypted, 'base64')
      return safeStorage.decryptString(buffer)
    } catch {
      // If decryption fails, value may be stored as plaintext from before migration
      return encrypted
    }
  }
  return encrypted
}

function loadSecureConfig(): { anthropicKey?: string; perplexityKey?: string; geminiKey?: string } {
  try {
    const data = fs.readFileSync(CONFIG_FILE, 'utf-8')
    const raw = JSON.parse(data)
    return {
      anthropicKey: raw.anthropicKey ? decryptValue(raw.anthropicKey) : undefined,
      perplexityKey: raw.perplexityKey ? decryptValue(raw.perplexityKey) : undefined,
      geminiKey: raw.geminiKey ? decryptValue(raw.geminiKey) : undefined
    }
  } catch {
    return {}
  }
}

function saveSecureConfig(config: { anthropicKey?: string; perplexityKey?: string; geminiKey?: string }) {
  const encrypted: Record<string, string> = {}
  if (config.anthropicKey) encrypted.anthropicKey = encryptValue(config.anthropicKey)
  if (config.perplexityKey) encrypted.perplexityKey = encryptValue(config.perplexityKey)
  if (config.geminiKey) encrypted.geminiKey = encryptValue(config.geminiKey)
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(encrypted, null, 2), { mode: 0o600 })
}

/** Send decrypted config keys to the agent process */
function sendConfigToAgent(config: { anthropicKey?: string; perplexityKey?: string; geminiKey?: string }) {
  if (agentProcess && config.anthropicKey) {
    try {
      agentProcess.send({ command: 'config:keys', payload: config })
    } catch {
      safeError('[Main] Failed to send config to agent')
    }
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    titleBarStyle: 'hiddenInset',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })

  // Navigation guards: prevent renderer from navigating to external URLs
  mainWindow.webContents.on('will-navigate', (event, url) => {
    const allowedOrigins = ['file://', process.env['VITE_DEV_SERVER_URL'] || ''].filter(Boolean)
    const isAllowed = allowedOrigins.some(origin => url.startsWith(origin))
    if (!isAllowed) {
      safeLog('[Main] Blocked navigation to:', url)
      event.preventDefault()
    }
  })

  // Block new window creation (open external links in default browser instead)
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://') || url.startsWith('http://')) {
      shell.openExternal(url)
    }
    return { action: 'deny' }
  })

  // Load the app
  if (isDev && process.env['VITE_DEV_SERVER_URL']) {
    mainWindow.loadURL(process.env['VITE_DEV_SERVER_URL'])
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'))
  }

  mainWindow.on('closed', () => {
    mainWindow = null
  })
}

function spawnAgentProcess() {
  safeLog('[Main] Spawning agent process...')

  try {
    // Use inherit for stdio to avoid EPIPE errors, IPC channel for communication
    agentProcess = fork(AGENT_PATH, [], {
      stdio: ['ignore', 'inherit', 'inherit', 'ipc'],
      env: {
        ...process.env,
        VIBEPATENT_MODE: 'agent'
      }
    })

    agentProcess.on('message', (message: { id?: string; result?: unknown; type?: string; [key: string]: unknown }) => {
      // If this is a response to a pending request, resolve it
      if (message.id && pendingRequests.has(message.id)) {
        const pending = pendingRequests.get(message.id)!
        clearTimeout(pending.timer)
        pendingRequests.delete(message.id)
        pending.resolve(message.result)
        return
      }

      // Otherwise forward events to renderer
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('agent:event', message)
      }
    })

    agentProcess.on('error', (err) => {
      safeError('[Main] Agent process error:', err)
    })

    agentProcess.on('exit', (code) => {
      safeLog(`[Main] Agent process exited with code ${code}`)
      agentProcess = null
      // Reject all pending requests
      for (const [id, pending] of pendingRequests) {
        clearTimeout(pending.timer)
        pending.resolve({ success: false, error: 'Agent process exited' })
      }
      pendingRequests.clear()
    })

    safeLog(`[Main] Agent Process Started (PID: ${agentProcess.pid})`)

  } catch (error) {
    safeError('[Main] Failed to spawn agent:', error)
  }
}

// Counter for unique message IDs
let messageCounter = 0

// Pending IPC request map — avoids per-call listener registration
const pendingRequests = new Map<string, { resolve: (value: unknown) => void; timer: ReturnType<typeof setTimeout> }>()

// IPC Handlers
ipcMain.handle('agent:command', async (_event, command: string, payload: unknown) => {
  safeLog('[Main] Received command:', command, payload)

  if (!agentProcess) {
    return { success: false, error: 'Agent process not running' }
  }

  return new Promise((resolve) => {
    const messageId = `${Date.now()}-${++messageCounter}-${command}`

    const timer = setTimeout(() => {
      pendingRequests.delete(messageId)
      resolve({ success: false, error: 'Timeout' })
    }, 30000) // 30 seconds timeout

    pendingRequests.set(messageId, { resolve, timer })
    try {
      agentProcess.send({ id: messageId, command, payload })
    } catch {
      clearTimeout(timer)
      pendingRequests.delete(messageId)
      resolve({ success: false, error: 'Failed to send command to agent' })
    }
  })
})

ipcMain.handle('agent:status', async () => {
  return {
    running: agentProcess !== null,
    pid: agentProcess?.pid ?? null
  }
})

ipcMain.handle('shell:openPath', async (_event, targetPath: string) => {
  // Validate path is within the vault root to prevent traversal
  const resolved = path.resolve(targetPath)
  const vaultResolved = path.resolve(VAULT_ROOT)
  if (!resolved.startsWith(vaultResolved + path.sep) && resolved !== vaultResolved) {
    safeError('[Main] Blocked openPath outside vault:', resolved)
    return 'Access denied: path outside vault'
  }
  return shell.openPath(resolved)
})

// Secure config handlers — encryption/decryption happens in main process only
ipcMain.handle('config:save-secure', async (_event, config: { anthropicKey?: string; perplexityKey?: string; geminiKey?: string }) => {
  try {
    saveSecureConfig(config)
    // Forward decrypted keys to agent process in-memory
    sendConfigToAgent(config)
    return { success: true }
  } catch (error) {
    safeError('[Main] Failed to save secure config:', error)
    return { success: false, error: 'Failed to save configuration' }
  }
})

ipcMain.handle('config:load-secure', async () => {
  try {
    const config = loadSecureConfig()
    return {
      success: true,
      config: {
        anthropicKey: config.anthropicKey || '',
        perplexityKey: config.perplexityKey || '',
        geminiKey: config.geminiKey || ''
      }
    }
  } catch (error) {
    safeError('[Main] Failed to load secure config:', error)
    return { success: false, error: 'Failed to load configuration' }
  }
})

// App lifecycle
app.whenReady().then(() => {
  if (!safeStorage.isEncryptionAvailable()) {
    safeLog('[Main] WARNING: safeStorage encryption not available — API keys will be stored in plaintext')
  }

  createWindow()
  spawnAgentProcess()

  // Load saved config and forward decrypted keys to agent process
  const savedConfig = loadSecureConfig()
  // Wait briefly for agent process to initialize before sending config
  setTimeout(() => sendConfigToAgent(savedConfig), 1000)

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  // Kill agent process
  if (agentProcess) {
    agentProcess.kill()
    agentProcess = null
  }

  if (process.platform !== 'darwin') {
    app.quit()
  }
})

app.on('before-quit', () => {
  if (agentProcess) {
    agentProcess.kill()
    agentProcess = null
  }
})

import { contextBridge, ipcRenderer } from 'electron'

// Expose protected methods to the renderer process
contextBridge.exposeInMainWorld('electronAPI', {
  // Send command to agent
  sendCommand: (command: string, payload?: unknown) => {
    return ipcRenderer.invoke('agent:command', command, payload)
  },

  // Get agent status
  getAgentStatus: () => {
    return ipcRenderer.invoke('agent:status')
  },

  // Listen for agent events
  onAgentEvent: (callback: (event: unknown) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, data: unknown) => {
      callback(data)
    }
    ipcRenderer.on('agent:event', handler)

    // Return cleanup function
    return () => {
      ipcRenderer.removeListener('agent:event', handler)
    }
  },

  // Open folder in system file manager
  openPath: (path: string) => {
    return ipcRenderer.invoke('shell:openPath', path)
  },

  // Secure config storage (encrypted via main process safeStorage)
  saveSecureConfig: (config: { anthropicKey?: string; perplexityKey?: string; geminiKey?: string }) => {
    return ipcRenderer.invoke('config:save-secure', config)
  },

  loadSecureConfig: () => {
    return ipcRenderer.invoke('config:load-secure')
  }
})

// Type declarations for TypeScript
declare global {
  interface Window {
    electronAPI: {
      sendCommand: (command: string, payload?: unknown) => Promise<{
        success: boolean
        data?: unknown
        error?: string
      }>
      getAgentStatus: () => Promise<{
        running: boolean
        pid: number | null
      }>
      onAgentEvent: (callback: (event: unknown) => void) => () => void
      openPath: (path: string) => Promise<string>
      saveSecureConfig: (config: { anthropicKey?: string; perplexityKey?: string; geminiKey?: string }) => Promise<{ success: boolean; error?: string }>
      loadSecureConfig: () => Promise<{ success: boolean; config?: { anthropicKey: string; perplexityKey: string; geminiKey: string }; error?: string }>
    }
  }
}

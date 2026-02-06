export function useElectronAPI() {
  return {
    sendCommand: (command: string, payload?: unknown) =>
      window.electronAPI?.sendCommand(command, payload),
    openPath: (path: string) =>
      window.electronAPI?.openPath(path),
    onAgentEvent: (callback: (event: string, data: unknown) => void) =>
      window.electronAPI?.onAgentEvent(callback),
    removeAgentEventListener: () =>
      window.electronAPI?.removeAgentEventListener?.(),
    isAvailable: !!window.electronAPI
  }
}

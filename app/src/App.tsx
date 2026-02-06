import { AppProvider, useApp } from './hooks/useAppState'
import HomeView from './views/HomeView'
import SettingsView from './views/SettingsView'
import WorkflowView from './views/WorkflowView'
import ErrorBoundary from './components/ErrorBoundary'

// Re-export StatusDot for any external consumers
export { StatusDot } from './components/StatusDot'

function AppContent() {
  const { state } = useApp()

  if (state.view === 'settings') return <SettingsView />
  if (state.view === 'workflow') return <WorkflowView />
  return <HomeView />
}

function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <AppContent />
      </AppProvider>
    </ErrorBoundary>
  )
}

export default App

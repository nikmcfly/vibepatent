import React from 'react'
import { useApp } from '../hooks/useAppState'
import { WORKFLOW_STATES } from '../constants'
import { getSignalColor } from '../utils'
import CollapsibleSection from '../components/CollapsibleSection'
import AgentActivityLog from '../components/AgentActivityLog'
import ValidationProgress from '../components/ValidationProgress'
import ClaimsViewer from '../components/ClaimsViewer'
import PPAPreviewModal from '../components/PPAPreviewModal'

function WorkflowView() {
  const { state, dispatch, exitDemoMode } = useApp()

  const {
    isDemoMode, isRunning, currentPhase, events,
    resultsTab, expandedSections, phaseData,
    claimsPreview, originalThesis, thesis,
    completedProjectId, agentStatus, apiUsage,
    showContinueModal, additionalIterations,
    showPPAPreview, ppaContent, ppaPath
  } = state

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', background: 'var(--bg-primary)', overflow: 'hidden' }}>
      <nav style={{
        display: 'flex', alignItems: 'center', padding: '0 20px', paddingLeft: '80px',
        height: '48px', borderBottom: '1px solid var(--border)',
        background: 'var(--bg-secondary)', WebkitAppRegion: 'drag'
      } as React.CSSProperties}>
        <button onClick={() => isDemoMode ? exitDemoMode() : dispatch({ type: 'SET_VIEW', view: 'home' })} style={{
          padding: '6px 12px', background: 'var(--bg-tertiary)', borderRadius: '6px',
          fontSize: '13px', color: 'var(--text-primary)', marginRight: '16px',
          WebkitAppRegion: 'no-drag'
        } as React.CSSProperties}>
          {isDemoMode ? 'Exit Demo' : 'Back'}
        </button>
        <div style={{ fontWeight: 600 }}>Patent Workflow</div>
        {isDemoMode && (
          <div style={{
            marginLeft: '12px', padding: '4px 10px',
            background: 'rgba(234, 179, 8, 0.2)', border: '1px solid var(--warning)',
            borderRadius: '12px', fontSize: '11px', color: 'var(--warning)',
            fontWeight: 500, WebkitAppRegion: 'no-drag'
          } as React.CSSProperties}>
            🍞 DEMO MODE - Blockchain Toaster Patent
          </div>
        )}
        {/* Execution Controls Toolbar - hidden in demo mode */}
        {!isDemoMode && (
        <div style={{
          marginLeft: '12px', display: 'flex', alignItems: 'center', gap: '8px',
          padding: '4px 8px', background: 'var(--bg-tertiary)', borderRadius: '8px',
          WebkitAppRegion: 'no-drag'
        } as React.CSSProperties}>
          {isRunning ? (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '0 8px' }}>
                <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--accent)', animation: 'pulse 1.5s infinite' }} />
                <span style={{ fontSize: '12px', color: 'var(--accent)' }}>Running</span>
              </div>
              <button
                onClick={async () => {
                  if (window.electronAPI?.sendCommand) {
                    await window.electronAPI.sendCommand('killchain:pause')
                    dispatch({ type: 'ADD_EVENT', event: { event: 'session:pausing', data: { message: 'Pausing at next checkpoint...' }, timestamp: Date.now() } })
                  }
                }}
                title="Pause at next checkpoint"
                style={{ width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--warning)', color: 'white', borderRadius: '6px', fontSize: '14px', border: 'none', cursor: 'pointer' }}
              >
                {'⏸'}
              </button>
              <button
                onClick={async () => {
                  if (window.electronAPI?.sendCommand) {
                    await window.electronAPI.sendCommand('killchain:cancel')
                  }
                  dispatch({ type: 'SET_RUNNING', running: false })
                  dispatch({ type: 'ADD_EVENT', event: { event: 'session:cancelled', data: { message: 'Cancelled by user' }, timestamp: Date.now() } })
                }}
                title="Stop and cancel"
                style={{ width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--error)', color: 'white', borderRadius: '6px', fontSize: '12px', border: 'none', cursor: 'pointer' }}
              >
                X
              </button>
            </>
          ) : currentPhase && currentPhase !== 'COMPLETED' ? (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '0 8px' }}>
                <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--warning)' }} />
                <span style={{ fontSize: '12px', color: 'var(--warning)' }}>Paused</span>
              </div>
              <button
                onClick={async () => {
                  if (window.electronAPI?.sendCommand && completedProjectId) {
                    dispatch({ type: 'SET_RUNNING', running: true })
                    dispatch({ type: 'ADD_EVENT', event: { event: 'session:resuming', data: { message: 'Resuming from ' + currentPhase + '...' }, timestamp: Date.now() } })
                    const result = await window.electronAPI.sendCommand('killchain:resume', { projectId: completedProjectId })
                    if (!result?.success && !result?.paused) {
                      dispatch({ type: 'SET_RUNNING', running: false })
                      dispatch({ type: 'ADD_EVENT', event: { event: 'session:error', data: { message: result?.error || 'Failed to resume' }, timestamp: Date.now() } })
                    }
                  }
                }}
                title="Resume execution"
                style={{ width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--success)', color: 'white', borderRadius: '6px', fontSize: '16px', border: 'none', cursor: 'pointer' }}
              >
                {'▶'}
              </button>
            </>
          ) : currentPhase === 'COMPLETED' ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '0 8px' }}>
              <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--success)' }} />
              <span style={{ fontSize: '12px', color: 'var(--success)' }}>Complete</span>
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '0 8px' }}>
              <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--text-secondary)' }} />
              <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Ready</span>
            </div>
          )}
        </div>
        )}
        {currentPhase === 'COMPLETED' && completedProjectId && !isDemoMode && (
          <div style={{
            marginLeft: 'auto', display: 'flex', gap: '8px', alignItems: 'center',
            WebkitAppRegion: 'no-drag', position: 'relative'
          } as React.CSSProperties}>
            {/* Run More button with dropdown */}
            <div style={{ position: 'relative' }}>
              <button
                onClick={() => dispatch({ type: 'SET_SHOW_CONTINUE_MODAL', show: !showContinueModal })}
                style={{
                  padding: '6px 12px',
                  background: showContinueModal ? 'var(--accent)' : 'var(--bg-tertiary)',
                  color: showContinueModal ? 'white' : 'var(--text-primary)',
                  borderRadius: '6px', fontSize: '12px', fontWeight: 500,
                  border: '1px solid var(--border)', cursor: 'pointer',
                  display: 'flex', alignItems: 'center', gap: '6px'
                }}
              >
                Run More
                <span style={{ fontSize: '10px' }}>{showContinueModal ? '▲' : '▼'}</span>
              </button>

              {showContinueModal && (
                <div style={{
                  position: 'absolute', top: '100%', right: 0, marginTop: '8px',
                  width: '320px', background: 'var(--bg-secondary)', border: '1px solid var(--border)',
                  borderRadius: '12px', padding: '16px', boxShadow: '0 8px 32px rgba(0,0,0,0.3)', zIndex: 100
                }}>
                  <div style={{ marginBottom: '12px' }}>
                    <div style={{ fontSize: '14px', fontWeight: 600, marginBottom: '4px' }}>Stress Test Your Claims</div>
                    <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Run additional validation rounds to find weaknesses</div>
                  </div>

                  <div style={{ marginBottom: '16px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                      <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Additional iterations</span>
                      <span style={{ fontSize: '14px', fontWeight: 600, color: 'var(--accent)' }}>{additionalIterations}</span>
                    </div>
                    <input type="range" min="1" max="10" value={additionalIterations}
                      onChange={(e) => dispatch({ type: 'SET_ADDITIONAL_ITERATIONS', count: Number(e.target.value) })}
                      style={{ width: '100%', height: '6px', borderRadius: '3px', background: `linear-gradient(to right, var(--accent) ${(additionalIterations - 1) / 9 * 100}%, var(--bg-tertiary) ${(additionalIterations - 1) / 9 * 100}%)`, appearance: 'none', cursor: 'pointer' }}
                    />
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '4px' }}>
                      <span style={{ fontSize: '10px', color: 'var(--text-secondary)' }}>1</span>
                      <span style={{ fontSize: '10px', color: 'var(--text-secondary)' }}>10</span>
                    </div>
                  </div>

                  <div style={{ padding: '12px', background: 'var(--bg-tertiary)', borderRadius: '8px', marginBottom: '16px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                      <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Iterations</span>
                      <span style={{ fontSize: '12px' }}>{additionalIterations} drafts × 7 strikes</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                      <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>API calls</span>
                      <span style={{ fontSize: '12px' }}>~{additionalIterations * 7 * 2}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: '8px', borderTop: '1px solid var(--border)', marginTop: '8px' }}>
                      <span style={{ fontSize: '13px', fontWeight: 500 }}>Est. cost</span>
                      <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--warning)' }}>~${(additionalIterations * 7 * 0.08).toFixed(2)}</span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      onClick={() => dispatch({ type: 'SET_SHOW_CONTINUE_MODAL', show: false })}
                      style={{ flex: 1, padding: '10px', background: 'var(--bg-tertiary)', color: 'var(--text-primary)', borderRadius: '8px', fontSize: '13px', fontWeight: 500, border: 'none', cursor: 'pointer' }}
                    >
                      Cancel
                    </button>
                    <button
                      onClick={async () => {
                        if (window.electronAPI?.sendCommand && completedProjectId) {
                          dispatch({ type: 'SET_SHOW_CONTINUE_MODAL', show: false })
                          dispatch({ type: 'SET_RUNNING', running: true })
                          dispatch({ type: 'SET_PHASE', phase: 'VALIDATION_LOOP' })
                          dispatch({ type: 'ADD_EVENT', event: { event: 'session:resuming', data: { message: `Running ${additionalIterations} more validation iterations...` }, timestamp: Date.now() } })

                          await window.electronAPI.sendCommand('killchain:configure', {
                            limits: { maxDrafts: additionalIterations, maxStrikes: 7, maxRetriesPerStrike: 3 }
                          })
                          await window.electronAPI.sendCommand('killchain:load', { projectId: completedProjectId })
                          const result = await window.electronAPI.sendCommand('killchain:resume', { projectId: completedProjectId })

                          if (!result?.success && !result?.paused) {
                            dispatch({ type: 'SET_RUNNING', running: false })
                            dispatch({ type: 'SET_PHASE', phase: 'COMPLETED' })
                            dispatch({ type: 'ADD_EVENT', event: { event: 'session:error', data: { message: result?.error || 'Failed to continue validation' }, timestamp: Date.now() } })
                          }
                        }
                      }}
                      style={{ flex: 2, padding: '10px', background: 'var(--accent)', color: 'white', borderRadius: '8px', fontSize: '13px', fontWeight: 500, border: 'none', cursor: 'pointer' }}
                    >
                      Run {additionalIterations} More →
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Preview PPA button */}
            <button
              title="Preview PPA draft"
              onClick={async () => {
                if (completedProjectId && window.electronAPI) {
                  const result = await window.electronAPI.sendCommand('vault:export', { projectId: completedProjectId, format: 'markdown' }) as { success?: boolean; content?: string; path?: string; error?: string }
                  if (result.success && result.content) {
                    dispatch({ type: 'SET_PPA', show: true, content: result.content, path: result.path || null })
                  } else {
                    alert('Failed to generate preview: ' + (result.error || 'Unknown error'))
                  }
                }
              }}
              style={{ padding: '6px 12px', background: 'var(--accent)', color: 'white', borderRadius: '6px', fontSize: '12px', fontWeight: 500, border: 'none', cursor: 'pointer' }}
            >
              View PPA
            </button>

            {/* Open in Finder button */}
            <button
              title="Open project folder in Finder"
              onClick={() => {
                if (agentStatus?.vault.path && completedProjectId && window.electronAPI?.openPath) {
                  window.electronAPI.openPath(`${agentStatus.vault.path}/${completedProjectId}`)
                }
              }}
              style={{ padding: '6px 12px', background: 'var(--bg-tertiary)', color: 'var(--text-primary)', borderRadius: '6px', fontSize: '12px', fontWeight: 500, border: '1px solid var(--border)', cursor: 'pointer' }}
            >
              Open Folder
            </button>
          </div>
        )}
      </nav>

      {/* Horizontal Progress Bar */}
      {(() => {
        const currentIndex = WORKFLOW_STATES.findIndex(s => s.id === currentPhase)
        const activeState = WORKFLOW_STATES.find(s => s.id === currentPhase)

        return (
          <div style={{ padding: '8px 20px', background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <span style={{ fontSize: '13px', fontWeight: 500 }}>
                  {currentPhase === 'COMPLETED' ? 'Analysis Complete' : activeState?.description || 'Processing...'}
                </span>
                {isRunning && (
                  <div style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'var(--accent)', animation: 'pulse 1.5s infinite' }} />
                )}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                {apiUsage && (
                  <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                    Est. cost: <span style={{ color: 'var(--warning)', fontWeight: 500 }}>${apiUsage.totalEstimatedCost}</span>
                  </span>
                )}
                <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                  {currentPhase === 'COMPLETED'
                    ? `Step ${WORKFLOW_STATES.length} of ${WORKFLOW_STATES.length}`
                    : `Step ${Math.max(1, currentIndex + 1)} of ${WORKFLOW_STATES.length}`
                  }
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              {WORKFLOW_STATES.map((wfState, index) => {
                const isActive = currentPhase === wfState.id
                const isPast = currentIndex > index || currentPhase === 'COMPLETED'
                const isLast = index === WORKFLOW_STATES.length - 1

                return (
                  <div key={wfState.id} style={{ display: 'flex', alignItems: 'center', flex: isLast ? '0 0 auto' : 1 }}>
                    <div
                      title={`${wfState.label}: ${wfState.description}`}
                      style={{
                        width: '22px', height: '22px', borderRadius: '50%',
                        background: isPast ? 'var(--success)' : isActive ? 'var(--accent)' : 'var(--bg-tertiary)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontSize: '10px', fontWeight: 600,
                        color: isPast || isActive ? 'white' : 'var(--text-secondary)',
                        flexShrink: 0, cursor: 'default'
                      }}
                    >
                      {isPast ? '✓' : index + 1}
                    </div>
                    {!isLast && (
                      <div style={{
                        flex: 1, height: '2px', margin: '0 6px',
                        background: isPast ? 'var(--success)' : 'var(--bg-tertiary)', borderRadius: '1px'
                      }} />
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )
      })()}

      <div style={{ flex: 1, display: 'flex', minHeight: 0 }}>
        {/* Main Content */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
          {/* Tab bar */}
          <div style={{ padding: '12px 20px', borderBottom: '1px solid var(--border)', flexShrink: 0, display: 'flex', gap: '8px', alignItems: 'center' }}>
            <button
              onClick={() => dispatch({ type: 'SET_RESULTS_TAB', tab: 'progress' })}
              style={{
                padding: '8px 16px',
                background: resultsTab === 'progress' ? 'var(--accent)' : 'var(--bg-tertiary)',
                color: resultsTab === 'progress' ? 'white' : 'var(--text-secondary)',
                borderRadius: '6px', fontSize: '13px', fontWeight: 500
              }}
            >
              Progress
            </button>
            <button
              onClick={() => dispatch({ type: 'SET_RESULTS_TAB', tab: 'claims' })}
              disabled={!claimsPreview && !phaseData.claimsV1}
              style={{
                padding: '8px 16px',
                background: resultsTab === 'claims' ? 'var(--accent)' : 'var(--bg-tertiary)',
                color: resultsTab === 'claims' ? 'white' : 'var(--text-secondary)',
                borderRadius: '6px', fontSize: '13px', fontWeight: 500,
                opacity: (claimsPreview || phaseData.claimsV1) ? 1 : 0.4
              }}
            >
              Claims {claimsPreview ? '✓' : phaseData.claimsV1 ? '(draft)' : ''}
            </button>
            {resultsTab === 'progress' && (
              <div style={{ marginLeft: 'auto' }}>
                <button
                  onClick={() => dispatch({ type: 'TOGGLE_SECTION', section: 'activity' })}
                  style={{
                    padding: '4px 10px',
                    background: expandedSections.has('activity') ? 'var(--bg-tertiary)' : 'transparent',
                    color: 'var(--text-secondary)', borderRadius: '4px', fontSize: '11px',
                    border: '1px solid var(--border)'
                  }}
                >
                  {expandedSections.has('activity') ? 'Hide Log' : 'Show Log'}
                </button>
              </div>
            )}
          </div>

          {/* Progress Tab */}
          {resultsTab === 'progress' && (
            <div style={{ flex: 1, overflowY: 'auto', minHeight: 0, padding: '20px' }}>
              {/* Current Phase Banner */}
              {isRunning && currentPhase && currentPhase !== 'COMPLETED' && (
                <div style={{ padding: '16px', background: 'rgba(59, 130, 246, 0.1)', border: '1px solid var(--accent)', borderRadius: '10px', marginBottom: '20px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <div style={{ width: '12px', height: '12px', borderRadius: '50%', background: 'var(--accent)', animation: 'pulse 1.5s infinite' }} />
                    <div>
                      <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--accent)' }}>
                        {WORKFLOW_STATES.find(s => s.id === currentPhase)?.label || currentPhase}
                      </div>
                      <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                        {currentPhase === 'THESIS_INTAKE' && 'Analyzing your invention thesis...'}
                        {currentPhase === 'KILL_QUERY_GENERATION' && 'Generating adversarial search queries...'}
                        {currentPhase === 'SEARCH_EXECUTION' && 'Searching for prior art across web, academic, and patents...'}
                        {currentPhase === 'THREAT_ANALYSIS' && 'Analyzing threats to patentability...'}
                        {currentPhase === 'CLAIM_DRAFTING' && 'Drafting patent claims...'}
                        {currentPhase === 'VALIDATION_LOOP' && 'Running 7-strike validation...'}
                        {currentPhase === 'DOCUMENT_COMPILATION' && 'Compiling final document...'}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Section: Original Thesis */}
              {(originalThesis || thesis) && (
                <CollapsibleSection
                  title="Your Original Idea" icon="1" color="var(--bg-tertiary)"
                  expanded={expandedSections.has('thesis')}
                  onToggle={() => dispatch({ type: 'TOGGLE_SECTION', section: 'thesis' })}
                  completed={true}
                >
                  <div style={{ fontSize: '14px', lineHeight: '1.6', fontStyle: 'italic', color: 'var(--text-secondary)' }}>
                    {originalThesis || thesis}
                  </div>
                </CollapsibleSection>
              )}

              {/* Section: AI Analysis */}
              {phaseData.thesis && (
                <CollapsibleSection
                  title="AI Understanding" icon="2" color="var(--accent)"
                  expanded={expandedSections.has('analysis')}
                  onToggle={() => dispatch({ type: 'TOGGLE_SECTION', section: 'analysis' })}
                  completed={true}
                >
                  {phaseData.thesis.problem && (
                    <div style={{ marginBottom: '16px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                        <span style={{ fontSize: '10px', fontWeight: 600, padding: '3px 8px', borderRadius: '4px', background: 'var(--error-dim)', color: 'var(--error)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Problem</span>
                      </div>
                      <div style={{ fontSize: '14px', lineHeight: 1.6 }}>{phaseData.thesis.problem}</div>
                    </div>
                  )}
                  {phaseData.thesis.novelAspects && phaseData.thesis.novelAspects.length > 0 && (
                    <div style={{ marginBottom: '16px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                        <span style={{ fontSize: '10px', fontWeight: 600, padding: '3px 8px', borderRadius: '4px', background: 'var(--success-dim)', color: 'var(--success)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Novelty</span>
                      </div>
                      <ul style={{ margin: 0, paddingLeft: '20px', fontSize: '14px', lineHeight: 1.6 }}>
                        {phaseData.thesis.novelAspects.map((a: string, i: number) => <li key={i} style={{ marginBottom: '4px' }}>{a}</li>)}
                      </ul>
                    </div>
                  )}
                  {phaseData.thesis.technicalField && (
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                        <span style={{ fontSize: '10px', fontWeight: 600, padding: '3px 8px', borderRadius: '4px', background: 'var(--accent-dim)', color: 'var(--accent)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Technical Field</span>
                      </div>
                      <div style={{ fontSize: '14px', lineHeight: 1.6 }}>{phaseData.thesis.technicalField}</div>
                    </div>
                  )}
                </CollapsibleSection>
              )}

              {/* Section: Prior Art */}
              {phaseData.searchResults && (
                <CollapsibleSection
                  title={`Prior Art Found (${phaseData.searchResults.total} results)`}
                  icon="3" color="var(--warning)"
                  expanded={expandedSections.has('priorart')}
                  onToggle={() => dispatch({ type: 'TOGGLE_SECTION', section: 'priorart' })}
                  completed={true}
                  preview={phaseData.searchResults.topThreats?.length > 0
                    ? `Top threats: ${phaseData.searchResults.topThreats.slice(0, 3).join(', ')}`
                    : `${phaseData.searchResults.web} web, ${phaseData.searchResults.academic} academic, ${phaseData.searchResults.patents} patents`
                  }
                >
                  <div style={{ fontSize: '14px', marginBottom: '12px' }}>
                    {phaseData.searchResults.web} web, {phaseData.searchResults.academic} academic, {phaseData.searchResults.patents} patents
                  </div>
                  {phaseData.searchResults.topThreats && phaseData.searchResults.topThreats.length > 0 && (
                    <div>
                      <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '8px', textTransform: 'uppercase' }}>
                        Highest Threat Prior Art
                      </div>
                      {phaseData.searchResults.topThreats.slice(0, 5).map((threat: string, i: number) => (
                        <div key={i} style={{
                          display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 10px',
                          marginBottom: '6px', background: 'var(--bg-elevated)', borderRadius: '6px',
                          borderLeft: `3px solid ${i < 2 ? 'var(--error)' : i < 4 ? 'var(--warning)' : 'var(--text-tertiary)'}`
                        }}>
                          <span style={{
                            fontSize: '10px', fontWeight: 600, padding: '2px 6px', borderRadius: '3px',
                            background: i < 2 ? 'var(--error-dim)' : i < 4 ? 'var(--warning-dim)' : 'var(--bg-tertiary)',
                            color: i < 2 ? 'var(--error)' : i < 4 ? 'var(--warning)' : 'var(--text-secondary)'
                          }}>
                            {i < 2 ? 'HIGH' : i < 4 ? 'MED' : 'LOW'}
                          </span>
                          <span style={{ fontSize: '13px', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {threat}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </CollapsibleSection>
              )}

              {/* Section: Validation Progress */}
              {(currentPhase === 'VALIDATION_LOOP' || phaseData.evolution || phaseData.finalVerdict) && (
                <CollapsibleSection
                  title={phaseData.finalVerdict
                    ? `Validation Complete - ${phaseData.finalVerdict.signal.replace('_', ' ')}`
                    : `Validation in Progress`}
                  icon="4"
                  color={getSignalColor(phaseData.finalVerdict?.signal)}
                  expanded={expandedSections.has('validation')}
                  onToggle={() => dispatch({ type: 'TOGGLE_SECTION', section: 'validation' })}
                  completed={!!phaseData.finalVerdict && phaseData.finalVerdict.signal === 'GREEN_LIGHT'}
                >
                  <ValidationProgress
                    currentDraft={phaseData.currentDraft}
                    currentStrike={phaseData.currentStrike}
                    evolution={phaseData.evolution}
                    finalVerdict={phaseData.finalVerdict}
                    isRunning={isRunning && currentPhase === 'VALIDATION_LOOP'}
                  />
                </CollapsibleSection>
              )}

              {/* Section: Validation History */}
              {phaseData.validationHistory && phaseData.validationHistory.length > 0 && (
                <CollapsibleSection
                  title={`Strike Details (${phaseData.validationHistory.length})`}
                  icon="5" color="var(--text-secondary)"
                  expanded={expandedSections.has('strikeDetails')}
                  onToggle={() => dispatch({ type: 'TOGGLE_SECTION', section: 'strikeDetails' })}
                  completed={currentPhase === 'COMPLETED' || currentPhase === 'DOCUMENT_COMPILATION'}
                >
                  {phaseData.validationHistory.map((strike, i) => {
                    const verdictColor = getSignalColor(strike.verdict)
                    return (
                      <div key={i} style={{
                        padding: '10px', background: 'var(--bg-tertiary)', borderRadius: '6px',
                        marginBottom: i < phaseData.validationHistory!.length - 1 ? '6px' : 0,
                        borderLeft: `3px solid ${verdictColor}`
                      }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: strike.criticism || strike.changes ? '6px' : 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span style={{ fontSize: '12px', fontWeight: 600 }}>#{strike.strike}</span>
                            <span style={{ fontSize: '10px', color: 'var(--text-secondary)' }}>{strike.angle}</span>
                          </div>
                          <span style={{ fontSize: '10px', padding: '2px 6px', background: verdictColor, color: 'white', borderRadius: '3px', fontWeight: 600 }}>
                            {strike.verdict.replace('_', ' ')}
                          </span>
                        </div>
                        {strike.criticism && (
                          <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginBottom: '2px' }}>
                            <span style={{ color: 'var(--error)' }}>Issue:</span> {strike.criticism.slice(0, 150)}{strike.criticism.length > 150 ? '...' : ''}
                          </div>
                        )}
                        {strike.changes && (
                          <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginBottom: '4px' }}>
                            <span style={{ color: 'var(--success)' }}>Context:</span> {strike.changes.slice(0, 150)}{strike.changes.length > 150 ? '...' : ''}
                          </div>
                        )}
                        {strike.references && strike.references.length > 0 && (
                          <div style={{ marginTop: '6px', paddingTop: '6px', borderTop: '1px solid var(--border)' }}>
                            <div style={{ fontSize: '10px', color: 'var(--text-secondary)', marginBottom: '4px', textTransform: 'uppercase' }}>Cited Prior Art</div>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                              {strike.references.map((ref, refIdx) => (
                                <span key={refIdx} title={ref.quote ? `"${ref.quote}"` : ref.element}
                                  style={{
                                    fontSize: '10px', padding: '2px 6px', background: 'var(--bg-secondary)',
                                    border: '1px solid var(--border)', borderRadius: '3px', color: 'var(--accent)',
                                    cursor: /^US\d{5,11}[A-Z]?\d*$/.test(ref.reference) ? 'pointer' : 'default'
                                  }}
                                  onClick={() => {
                                    if (/^US\d{5,11}[A-Z]?\d*$/.test(ref.reference)) {
                                      window.open(`https://patents.google.com/patent/${ref.reference}`, '_blank')
                                    }
                                  }}
                                >
                                  {ref.reference}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </CollapsibleSection>
              )}

              {/* Section: Complete */}
              {currentPhase === 'COMPLETED' && (
                <div style={{
                  padding: '16px',
                  background: phaseData.finalVerdict?.signal === 'GREEN_LIGHT'
                    ? 'rgba(34, 197, 94, 0.1)'
                    : phaseData.finalVerdict?.signal === 'YELLOW_LIGHT'
                    ? 'rgba(234, 179, 8, 0.1)'
                    : 'rgba(239, 68, 68, 0.1)',
                  border: `1px solid ${getSignalColor(phaseData.finalVerdict?.signal) || 'var(--success)'}`,
                  borderRadius: '10px', marginTop: '16px'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <div style={{
                      width: '32px', height: '32px', borderRadius: '50%',
                      background: getSignalColor(phaseData.finalVerdict?.signal) || 'var(--success)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: '16px', color: 'white'
                    }}>
                      {phaseData.finalVerdict?.signal === 'GREEN_LIGHT' ? '✓' :
                       phaseData.finalVerdict?.signal === 'YELLOW_LIGHT' ? '!' : '✗'}
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{
                        fontSize: '14px', fontWeight: 600,
                        color: getSignalColor(phaseData.finalVerdict?.signal) || 'var(--success)'
                      }}>
                        {phaseData.finalVerdict?.signal === 'GREEN_LIGHT' ? 'Patent Claims Ready' :
                         phaseData.finalVerdict?.signal === 'YELLOW_LIGHT' ? 'Claims Need Review' :
                         'Pivot Recommended'}
                      </div>
                      <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                        {phaseData.finalVerdict?.message ||
                         'Your invention has been transformed into legally defensible claims'}
                      </div>
                    </div>
                    <button
                      onClick={() => dispatch({ type: 'SET_RESULTS_TAB', tab: 'claims' })}
                      style={{
                        padding: '8px 16px',
                        background: getSignalColor(phaseData.finalVerdict?.signal) || 'var(--success)',
                        color: 'white', borderRadius: '6px', fontSize: '13px', fontWeight: 500
                      }}
                    >
                      View Claims
                    </button>
                  </div>
                </div>
              )}

              {/* Agent Activity Log */}
              {expandedSections.has('activity') && (
                <div style={{ marginTop: '20px' }}>
                  <AgentActivityLog events={events} />
                </div>
              )}

              {/* Empty state */}
              {!originalThesis && !phaseData.thesis && !isRunning && (
                <div style={{ textAlign: 'center', color: 'var(--text-secondary)', paddingTop: '40px' }}>
                  Start a patent analysis to see progress here...
                </div>
              )}
            </div>
          )}

          {/* Claims Tab */}
          {resultsTab === 'claims' && (claimsPreview || phaseData.claimsV1) && (
            <div style={{ flex: 1, overflowY: 'auto', minHeight: 0, padding: '20px' }}>
              {!claimsPreview && phaseData.claimsV1 && (
                <div style={{
                  padding: '12px 16px', background: 'rgba(251, 191, 36, 0.1)',
                  border: '1px solid var(--warning)', borderRadius: '8px',
                  marginBottom: '16px', fontSize: '13px', color: 'var(--warning)'
                }}>
                  Draft claims - validation in progress. Final claims will appear when validation completes.
                </div>
              )}
              <ClaimsViewer claimsJson={claimsPreview || phaseData.claimsV1 || '{}'} />
            </div>
          )}
        </div>
      </div>

      {/* PPA Preview Modal */}
      {showPPAPreview && ppaContent && (
        <PPAPreviewModal
          ppaContent={ppaContent}
          ppaPath={ppaPath}
          onClose={() => dispatch({ type: 'SET_PPA', show: false })}
        />
      )}
    </div>
  )
}

export default WorkflowView

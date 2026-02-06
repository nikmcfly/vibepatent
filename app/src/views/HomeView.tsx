import React from 'react'
import { useApp } from '../hooks/useAppState'
import { RESEARCH_TIERS } from '../constants'
import { getStatusLabel, getTimeAgo } from '../utils'
import WelcomeModal from '../components/WelcomeModal'
import PrivacyBadge from '../components/PrivacyBadge'
import ProjectListItem from '../components/ProjectListItem'

function HomeView() {
  const {
    state, dispatch,
    fetchProjects, saveSettings, startKillChain,
    handleWelcomeClose, handleWelcomeGoToSettings, loadDemoProject,
    loadProjectById
  } = useApp()

  const {
    agentStatus, showWelcomeModal, projects, loadingProjects,
    anthropicKey, perplexityKey, thesis, projectName,
    isRunning, currentPhase, maxDrafts, maxStrikes, maxRetries
  } = state

  const apiConfigured = agentStatus?.config?.anthropicConfigured

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', background: 'var(--bg-primary)', overflow: 'hidden' }}>
      {/* Welcome Modal for first-time users */}
      {showWelcomeModal && (
        <WelcomeModal
          onClose={handleWelcomeClose}
          onGoToSettings={handleWelcomeGoToSettings}
          onViewDemo={() => {
            handleWelcomeClose()
            loadDemoProject()
          }}
        />
      )}
      {/* Nav - with macOS traffic light offset */}
      <nav style={{
        display: 'flex',
        alignItems: 'center',
        padding: '0 20px',
        paddingLeft: '80px',
        height: '48px',
        borderBottom: '1px solid var(--border)',
        background: 'var(--bg-surface)',
        WebkitAppRegion: 'drag'
      } as React.CSSProperties}>
        <div style={{ fontWeight: 600, WebkitAppRegion: 'no-drag' } as React.CSSProperties}>VibePatent</div>
        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '12px', WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
          <PrivacyBadge />
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div style={{
              width: '8px',
              height: '8px',
              borderRadius: '50%',
              background: agentStatus ? 'var(--success)' : 'var(--error)'
            }} />
            <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
              {agentStatus ? 'Online' : 'Offline'}
            </span>
          </div>
          <button
            onClick={() => dispatch({ type: 'SET_VIEW', view: 'settings' })}
            title="Settings"
            style={{
              padding: '6px 10px',
              background: 'var(--bg-elevated)',
              borderRadius: '6px',
              fontSize: '14px',
              color: 'var(--text-secondary)',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              border: '1px solid var(--border)'
            }}
          >
            <span style={{ fontSize: '16px' }}>⚙</span>
            <span style={{ fontSize: '12px' }}>Settings</span>
          </button>
        </div>
      </nav>

      {/* Main - Split Pane Layout */}
      <div style={{ flex: 1, display: 'flex', minHeight: 0 }}>
        {/* Left Sidebar - Projects List with Grouping */}
        <div style={{
          width: '280px',
          background: 'var(--bg-surface)',
          borderRight: '1px solid var(--border)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden'
        }}>
          <div style={{ padding: '16px', borderBottom: '1px solid var(--border)' }}>
            <h2 style={{ fontSize: '14px', fontWeight: 600, marginBottom: '4px' }}>Projects</h2>
            <p style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>
              {projects.length} total {loadingProjects && '(loading...)'}
            </p>
          </div>
          <div style={{ flex: 1, overflowY: 'auto', padding: '8px' }}>
            {/* Demo Project - always first */}
            <div
              onClick={loadDemoProject}
              className="project-item"
              style={{
                padding: '10px 12px',
                background: 'var(--bg-elevated)',
                borderRadius: '10px',
                cursor: 'pointer',
                marginBottom: '8px',
                transition: 'all 0.15s',
                border: '1px solid var(--border-subtle)'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.borderColor = 'var(--accent)'
                e.currentTarget.style.background = 'var(--bg-hover)'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.borderColor = 'var(--border-subtle)'
                e.currentTarget.style.background = 'var(--bg-elevated)'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '4px' }}>
                <span className="status-dot complete" />
                <div style={{
                  fontSize: '13px',
                  fontWeight: 500,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                  flex: 1
                }}>
                  Blockchain Toaster
                </div>
                <div style={{
                  fontSize: '9px',
                  padding: '2px 8px',
                  background: 'var(--accent)',
                  color: 'white',
                  borderRadius: '10px',
                  fontWeight: 500,
                  flexShrink: 0
                }}>
                  Demo
                </div>
              </div>
              <div style={{ fontSize: '10px', color: 'var(--text-tertiary)', marginLeft: '18px' }}>
                Example project
              </div>
            </div>

            {projects.length === 0 ? (
              <div style={{
                padding: '20px',
                textAlign: 'center',
                color: 'var(--text-tertiary)'
              }}>
                <div style={{ fontSize: '12px', lineHeight: 1.5 }}>
                  No projects yet. Describe your idea on the right to begin.
                </div>
              </div>
            ) : (
              <>
                {(() => {
                  const activeProjects = projects.filter(p =>
                    !['COMPLETED', 'completed'].includes(p.status || '') &&
                    !['COMPLETED', 'completed'].includes(p.currentPhase || '')
                  )
                  const completedProjects = projects.filter(p =>
                    ['COMPLETED', 'completed'].includes(p.status || '') ||
                    ['COMPLETED', 'completed'].includes(p.currentPhase || '')
                  )

                  return (
                    <>
                      {activeProjects.length > 0 && (
                        <div style={{ marginBottom: '16px' }}>
                          <div style={{
                            fontSize: '10px',
                            fontWeight: 600,
                            color: 'var(--text-tertiary)',
                            textTransform: 'uppercase',
                            letterSpacing: '0.5px',
                            padding: '8px 4px 6px',
                            marginBottom: '4px'
                          }}>
                            Active ({activeProjects.length})
                          </div>
                          {activeProjects.map((project) => {
                            const { dotClass } = getStatusLabel(project.status, project.currentPhase)
                            const timeAgo = getTimeAgo(project.updatedAt || project.createdAt)
                            return (
                              <ProjectListItem
                                key={project.id}
                                project={project}
                                dotClass={dotClass}
                                timeAgo={timeAgo}
                                onSelect={async () => {
                                  await loadProjectById(project.id)
                                  dispatch({ type: 'SET_VIEW', view: 'workflow' })
                                }}
                                onDelete={async () => {
                                  if (confirm(`Delete "${project.name}"?`)) {
                                    if (window.electronAPI?.sendCommand) {
                                      await window.electronAPI.sendCommand('vault:delete', { projectId: project.id })
                                      fetchProjects()
                                    }
                                  }
                                }}
                                onRename={async (newName) => {
                                  if (window.electronAPI?.sendCommand) {
                                    await window.electronAPI.sendCommand('vault:rename', { projectId: project.id, newName })
                                    fetchProjects()
                                  }
                                }}
                              />
                            )
                          })}
                        </div>
                      )}

                      {completedProjects.length > 0 && (
                        <div>
                          <div style={{
                            fontSize: '10px',
                            fontWeight: 600,
                            color: 'var(--text-tertiary)',
                            textTransform: 'uppercase',
                            letterSpacing: '0.5px',
                            padding: '8px 4px 6px',
                            marginBottom: '4px'
                          }}>
                            Completed ({completedProjects.length})
                          </div>
                          {completedProjects.map((project) => {
                            const { dotClass } = getStatusLabel(project.status, project.currentPhase)
                            const timeAgo = getTimeAgo(project.updatedAt || project.createdAt)
                            return (
                              <ProjectListItem
                                key={project.id}
                                project={project}
                                dotClass={dotClass}
                                timeAgo={timeAgo}
                                onSelect={async () => {
                                  await loadProjectById(project.id)
                                  dispatch({ type: 'SET_VIEW', view: 'workflow' })
                                }}
                                onDelete={async () => {
                                  if (confirm(`Delete "${project.name}"?`)) {
                                    if (window.electronAPI?.sendCommand) {
                                      await window.electronAPI.sendCommand('vault:delete', { projectId: project.id })
                                      fetchProjects()
                                    }
                                  }
                                }}
                                onRename={async (newName) => {
                                  if (window.electronAPI?.sendCommand) {
                                    await window.electronAPI.sendCommand('vault:rename', { projectId: project.id, newName })
                                    fetchProjects()
                                  }
                                }}
                              />
                            )
                          })}
                        </div>
                      )}
                    </>
                  )
                })()}
              </>
            )}
          </div>
        </div>

        {/* Right Side - New Application Form */}
        <div style={{ flex: 1, overflowY: 'auto', minHeight: 0 }}>
          <div style={{ padding: '32px', paddingBottom: '100px', maxWidth: '600px', margin: '0 auto' }}>
          <div style={{ marginBottom: '24px' }}>
            <h1 style={{ fontSize: '24px', fontWeight: 600, marginBottom: '8px' }}>
              New Patent Application
            </h1>
            <p style={{ color: 'var(--text-secondary)', fontSize: '14px' }}>
              Describe your invention and we'll analyze it for patentability
            </p>
          </div>

        {/* API Keys Section - Inline */}
        {!apiConfigured && (
          <div style={{
            background: 'var(--bg-secondary)',
            borderRadius: '16px',
            padding: '20px',
            border: '1px solid var(--border)',
            marginBottom: '24px'
          }}>
            <h3 style={{ fontSize: '14px', marginBottom: '16px', color: 'var(--warning)' }}>
              Setup Required
            </h3>
            <div style={{ display: 'flex', gap: '12px', marginBottom: '12px' }}>
              <div style={{ flex: 1 }}>
                <input
                  type="password"
                  value={anthropicKey}
                  onChange={(e) => dispatch({ type: 'SET_API_KEY', provider: 'anthropic', key: e.target.value })}
                  placeholder="Anthropic API Key (sk-ant-...)"
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    background: 'var(--bg-tertiary)',
                    border: '1px solid var(--border)',
                    borderRadius: '8px',
                    color: 'var(--text-primary)',
                    fontSize: '13px',
                    fontFamily: 'monospace'
                  }}
                />
              </div>
              <div style={{ flex: 1 }}>
                <input
                  type="password"
                  value={perplexityKey}
                  onChange={(e) => dispatch({ type: 'SET_API_KEY', provider: 'perplexity', key: e.target.value })}
                  placeholder="Perplexity Key (optional)"
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    background: 'var(--bg-tertiary)',
                    border: '1px solid var(--border)',
                    borderRadius: '8px',
                    color: 'var(--text-primary)',
                    fontSize: '13px',
                    fontFamily: 'monospace'
                  }}
                />
              </div>
            </div>
            <button
              onClick={saveSettings}
              disabled={!anthropicKey}
              style={{
                padding: '10px 20px',
                background: anthropicKey ? 'var(--accent)' : 'var(--bg-tertiary)',
                color: 'white',
                borderRadius: '8px',
                fontSize: '13px',
                fontWeight: 500
              }}
            >
              Save API Keys
            </button>
          </div>
        )}

        {/* API Status Banner */}
        {agentStatus && (
          <div style={{
            background: 'var(--bg-secondary)',
            borderRadius: '12px',
            padding: '12px 16px',
            border: '1px solid var(--border)',
            marginBottom: '16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between'
          }}>
            <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <div style={{
                  width: '8px', height: '8px', borderRadius: '50%',
                  background: agentStatus.config?.anthropicConfigured ? 'var(--success)' : 'var(--error)'
                }} />
                <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Claude</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <div style={{
                  width: '8px', height: '8px', borderRadius: '50%',
                  background: agentStatus.config?.perplexityConfigured ? 'var(--success)' : 'var(--warning)'
                }} />
                <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Perplexity</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <div style={{
                  width: '8px', height: '8px', borderRadius: '50%',
                  background: agentStatus.config?.geminiConfigured ? 'var(--success)' : 'var(--warning)'
                }} />
                <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Gemini</span>
              </div>
            </div>
            {(!agentStatus.config?.anthropicConfigured || !agentStatus.config?.perplexityConfigured || !agentStatus.config?.geminiConfigured) && (
              <button
                onClick={() => dispatch({ type: 'SET_VIEW', view: 'settings' })}
                style={{
                  padding: '4px 10px',
                  background: 'transparent',
                  border: '1px solid var(--border)',
                  borderRadius: '6px',
                  fontSize: '11px',
                  color: 'var(--text-secondary)',
                  cursor: 'pointer'
                }}
              >
                Configure
              </button>
            )}
          </div>
        )}

        {/* Form */}
        <div style={{
          background: 'var(--bg-secondary)',
          borderRadius: '16px',
          padding: '24px',
          border: '1px solid var(--border)'
        }}>
          <h2 style={{ fontSize: '18px', marginBottom: '20px' }}>
            Start New Patent Application
          </h2>

          <div style={{ marginBottom: '16px' }}>
            <label style={{ display: 'block', fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '8px' }}>
              Project Name (optional)
            </label>
            <input
              type="text"
              value={projectName}
              onChange={(e) => dispatch({ type: 'SET_PROJECT_NAME', name: e.target.value })}
              placeholder="My Invention"
              style={{
                width: '100%', padding: '12px',
                background: 'var(--bg-tertiary)', border: '1px solid var(--border)',
                borderRadius: '8px', color: 'var(--text-primary)', fontSize: '14px'
              }}
            />
          </div>

          <div style={{ marginBottom: '20px' }}>
            <label style={{ display: 'block', fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '8px' }}>
              Invention Thesis *
            </label>
            <textarea
              value={thesis}
              onChange={(e) => dispatch({ type: 'SET_THESIS', thesis: e.target.value })}
              maxLength={50000}
              placeholder={`Example: A blockchain-powered toaster that uses machine learning to predict the optimal browning level based on the user's mood, detected via facial recognition. The toaster integrates with smart home systems to automatically order bread when supplies run low, and includes an NFT marketplace where users can trade their "toast profiles."

(But seriously: describe what your invention does, the problem it solves, and what makes it different from existing solutions)`}
              style={{
                width: '100%', minHeight: '180px', padding: '12px',
                background: 'var(--bg-tertiary)', border: '1px solid var(--border)',
                borderRadius: '8px', color: 'var(--text-primary)', fontSize: '14px',
                resize: 'vertical'
              }}
            />
          </div>

          {/* Research Depth Presets */}
          {!isRunning && (() => {
            const getSelectedTier = () => {
              if (maxDrafts === 3 && maxStrikes === 5) return 'quick'
              if (maxDrafts === 7 && maxStrikes === 7) return 'standard'
              if (maxDrafts === 10 && maxStrikes === 7) return 'deep'
              return 'custom'
            }
            const selectedTier = getSelectedTier()

            return (
              <div style={{
                padding: '20px', background: 'var(--bg-surface)', borderRadius: '12px',
                marginBottom: '16px', border: '1px solid var(--border)'
              }}>
                <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '16px' }}>
                  Research Depth
                </div>
                <div style={{ display: 'flex', gap: '12px', marginBottom: '16px' }}>
                  {RESEARCH_TIERS.map((tier) => {
                    const isSelected = selectedTier === tier.id
                    return (
                      <div
                        key={tier.id}
                        onClick={() => {
                          dispatch({ type: 'SET_VALIDATION_CONFIG', maxDrafts: tier.drafts, maxStrikes: tier.strikes, maxRetries: tier.retries })
                        }}
                        className={`research-card ${isSelected ? 'selected' : ''}`}
                        style={{
                          flex: 1, padding: '16px', borderRadius: '12px',
                          border: isSelected ? '2px solid var(--accent)' : '1px solid var(--border)',
                          background: isSelected ? 'var(--accent-dim)' : 'var(--bg-elevated)',
                          cursor: 'pointer', transition: 'all 0.2s ease', position: 'relative'
                        }}
                      >
                        {'recommended' in tier && tier.recommended && (
                          <span style={{
                            position: 'absolute', top: '-8px', right: '12px',
                            fontSize: '9px', backgroundColor: 'var(--accent)', color: 'white',
                            padding: '2px 8px', borderRadius: '4px', fontWeight: 600, textTransform: 'uppercase'
                          }}>
                            Recommended
                          </span>
                        )}
                        <div style={{
                          fontSize: '24px', fontWeight: 700,
                          color: isSelected ? 'var(--accent)' : 'var(--text-primary)', marginBottom: '4px'
                        }}>
                          ${tier.price}
                        </div>
                        <div style={{
                          fontSize: '14px', fontWeight: 600, marginBottom: '12px',
                          color: isSelected ? 'var(--accent)' : 'var(--text-secondary)'
                        }}>
                          {tier.label}
                        </div>
                        <ul style={{ fontSize: '11px', color: 'var(--text-tertiary)', margin: 0, padding: 0, listStyle: 'none' }}>
                          {tier.features.map((f, i) => (
                            <li key={i} style={{ marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <span style={{ color: 'var(--success)', fontSize: '10px' }}>✓</span>
                              {f}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )
                  })}
                </div>

                <div style={{
                  fontSize: '11px', color: 'var(--text-tertiary)', textAlign: 'center',
                  padding: '10px 12px', background: 'var(--bg-elevated)', borderRadius: '6px',
                  marginBottom: '12px', lineHeight: '1.5'
                }}>
                  {selectedTier === 'custom' ? (
                    <>Custom: {maxDrafts} drafts × {maxStrikes} strikes × {maxRetries} retries</>
                  ) : (
                    <>All tiers: Web + Academic + Patent search → Gemini threat analysis → 7-strike validation</>
                  )}
                </div>

                <details style={{ marginTop: '8px' }}>
                  <summary style={{ fontSize: '11px', color: 'var(--text-tertiary)', cursor: 'pointer', padding: '4px 0', userSelect: 'none' }}>
                    Cost breakdown ▾
                  </summary>
                  <div style={{ marginTop: '8px', padding: '12px', background: 'var(--bg-elevated)', borderRadius: '8px', fontSize: '11px', color: 'var(--text-secondary)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                      <span>Thesis → Claims draft</span><span style={{ color: 'var(--text-tertiary)' }}>Claude</span><span>~$0.15</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                      <span>Prior Art Search</span><span style={{ color: 'var(--text-tertiary)' }}>Perplexity</span><span>~$0.35</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                      <span>Threat Matrix</span><span style={{ color: 'var(--text-tertiary)' }}>Gemini/Claude</span><span>~$0.10</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                      <span>Validation loop</span><span style={{ color: 'var(--text-tertiary)' }}>Claude ⚔ Claude</span><span>~${((maxDrafts * maxStrikes * maxRetries) * 0.08).toFixed(2)}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: '8px', borderTop: '1px solid var(--border)', fontWeight: 600, color: 'var(--text-primary)' }}>
                      <span>Estimated Total</span><span>~${(0.60 + (maxDrafts * maxStrikes * maxRetries) * 0.08).toFixed(2)}</span>
                    </div>
                  </div>
                </details>
              </div>
            )
          })()}

          {isRunning ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{
                padding: '12px 16px', background: 'rgba(59, 130, 246, 0.15)',
                border: '1px solid var(--accent)', borderRadius: '10px',
                display: 'flex', alignItems: 'center', gap: '12px'
              }}>
                <div style={{ width: '12px', height: '12px', borderRadius: '50%', background: 'var(--accent)', animation: 'pulse 2s ease-in-out infinite' }} />
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: '14px', fontWeight: 500, color: 'var(--text-primary)' }}>Processing Patent</div>
                  <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                    {currentPhase ? `Phase: ${currentPhase.replace(/_/g, ' ')}` : 'Processing...'}
                  </div>
                </div>
              </div>
              <button
                onClick={() => dispatch({ type: 'SET_VIEW', view: 'workflow' })}
                style={{ width: '100%', padding: '14px', background: 'var(--accent)', color: 'white', borderRadius: '10px', fontSize: '15px', fontWeight: 500 }}
              >
                Return to Workflow →
              </button>
            </div>
          ) : (
            <button
              onClick={async () => {
                if (window.electronAPI?.sendCommand) {
                  await window.electronAPI.sendCommand('killchain:configure', {
                    limits: { maxDrafts, maxStrikes, maxRetriesPerStrike: maxRetries }
                  })
                }
                startKillChain()
              }}
              disabled={!thesis.trim() || !agentStatus?.config?.anthropicConfigured}
              title="Analyze your invention, search prior art, draft and validate patent claims"
              style={{
                width: '100%', padding: '14px',
                background: (thesis.trim() && agentStatus?.config?.anthropicConfigured) ? 'var(--accent)' : 'var(--bg-tertiary)',
                color: 'white', borderRadius: '10px', fontSize: '15px', fontWeight: 500,
                cursor: (thesis.trim() && agentStatus?.config?.anthropicConfigured) ? 'pointer' : 'not-allowed'
              }}
            >
              {!agentStatus?.config?.anthropicConfigured ? 'Configure API Key First' : 'Start Patent Analysis'}
            </button>
          )}
        </div>

        </div>
        </div>
      </div>
    </div>
  )
}

export default HomeView

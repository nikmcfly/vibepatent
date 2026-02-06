import type { ValidationEvolution, FinalVerdict } from '../types'
import { getSignalColor } from '../utils'

function ValidationProgress({
  currentDraft,
  currentStrike,
  evolution,
  finalVerdict,
  isRunning
}: {
  currentDraft?: number
  currentStrike?: number
  evolution?: ValidationEvolution
  finalVerdict?: FinalVerdict
  isRunning: boolean
}) {
  const maxStrikes = 7

  return (
    <div style={{ marginBottom: '20px' }}>
      {/* Final Verdict Banner */}
      {finalVerdict && (
        <div className={
          finalVerdict.signal === 'GREEN_LIGHT' ? 'success-box' :
          finalVerdict.signal === 'YELLOW_LIGHT' ? 'warning-box' : 'error-box'
        } style={{
          padding: '20px 24px',
          marginBottom: '16px',
          display: 'flex',
          alignItems: 'flex-start',
          gap: '16px',
          maxWidth: '720px'
        }}>
          <div style={{
            width: '44px',
            height: '44px',
            borderRadius: '12px',
            background: getSignalColor(finalVerdict.signal),
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '20px',
            color: 'white',
            flexShrink: 0
          }}>
            {finalVerdict.signal === 'GREEN_LIGHT' ? '✓' : finalVerdict.signal === 'YELLOW_LIGHT' ? '⚠' : '✗'}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{
              fontSize: '16px',
              fontWeight: 600,
              color: finalVerdict.signal === 'GREEN_LIGHT' ? 'var(--success-light)' :
                     finalVerdict.signal === 'YELLOW_LIGHT' ? 'var(--warning-light)' : 'var(--error-light)',
              marginBottom: '6px'
            }}>
              {finalVerdict.signal === 'GREEN_LIGHT' ? 'Patent Ready' :
               finalVerdict.signal === 'YELLOW_LIGHT' ? 'Claims Need Review' : 'Pivot Required'}
            </div>
            <div style={{
              fontSize: '14px',
              lineHeight: '1.6',
              color: 'var(--text-secondary)',
              maxWidth: '600px'
            }}>
              {finalVerdict.message}
            </div>
            {finalVerdict.signal === 'YELLOW_LIGHT' && (
              <div style={{ display: 'flex', gap: '8px', marginTop: '12px', flexWrap: 'wrap' }}>
                <button style={{
                  padding: '8px 16px',
                  background: 'var(--warning)',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  fontSize: '13px',
                  fontWeight: 500,
                  cursor: 'pointer'
                }}>
                  Review Conflicts
                </button>
                <button
                  onClick={() => {
                    console.log('Accept suggestion clicked')
                  }}
                  style={{
                    padding: '8px 16px',
                    background: 'var(--success-dim)',
                    color: 'var(--success)',
                    border: '1px solid var(--success)',
                    borderRadius: '6px',
                    fontSize: '13px',
                    fontWeight: 500,
                    cursor: 'pointer'
                  }}
                >
                  Accept Suggestion
                </button>
                <button
                  onClick={() => {
                    console.log('Keep original clicked')
                  }}
                  style={{
                    padding: '8px 16px',
                    background: 'transparent',
                    color: 'var(--text-secondary)',
                    border: '1px solid var(--border)',
                    borderRadius: '6px',
                    fontSize: '13px',
                    fontWeight: 500,
                    cursor: 'pointer'
                  }}
                >
                  Keep Original
                </button>
              </div>
            )}
          </div>
          <div style={{
            textAlign: 'right',
            fontSize: '12px',
            color: 'var(--text-tertiary)',
            flexShrink: 0
          }}>
            <div style={{ fontWeight: 500 }}>Draft v{finalVerdict.draftVersion}</div>
            {evolution && (
              <div style={{ marginTop: '4px' }}>{evolution.totalStrikes} strikes • {evolution.pivots} pivots</div>
            )}
          </div>
        </div>
      )}

      {/* Current Progress */}
      {isRunning && currentDraft && (
        <div style={{
          padding: '12px 16px',
          background: 'var(--bg-secondary)',
          borderRadius: '8px',
          marginBottom: '12px'
        }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            marginBottom: '12px'
          }}>
            <div style={{
              padding: '4px 12px',
              background: 'var(--accent)',
              color: 'white',
              borderRadius: '12px',
              fontSize: '12px',
              fontWeight: 600
            }}>
              Draft v{currentDraft}
            </div>
            <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
              Strike {currentStrike || 1} of {maxStrikes}
            </div>
            <div style={{
              marginLeft: 'auto',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}>
              <div className="loading-spinner" style={{
                width: '12px',
                height: '12px',
                border: '2px solid var(--border)',
                borderTopColor: 'var(--accent)',
                borderRadius: '50%',
                animation: 'spin 1s linear infinite'
              }} />
              <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                Validating...
              </span>
            </div>
          </div>

          {/* Strike Progress Bar */}
          <div style={{
            display: 'flex',
            gap: '4px',
            height: '8px'
          }}>
            {Array.from({ length: maxStrikes }).map((_, i) => {
              const strikeNum = i + 1
              const isActive = strikeNum === currentStrike
              const isPast = strikeNum < (currentStrike || 1)

              return (
                <div
                  key={i}
                  style={{
                    flex: 1,
                    background: isActive
                      ? 'var(--accent)'
                      : isPast
                      ? 'var(--success)'
                      : 'var(--bg-tertiary)',
                    borderRadius: '4px',
                    transition: 'background 0.3s'
                  }}
                />
              )
            })}
          </div>

          {/* Strike Labels */}
          <div style={{
            display: 'flex',
            gap: '4px',
            marginTop: '4px'
          }}>
            {['§102', '§103', '§112', 'Agg.', 'Re-ex', 'Final', 'Full'].map((label, i) => (
              <div
                key={i}
                style={{
                  flex: 1,
                  fontSize: '9px',
                  textAlign: 'center',
                  color: (i + 1) === currentStrike ? 'var(--accent)' : 'var(--text-tertiary)'
                }}
              >
                {label}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Evolution History */}
      {evolution && evolution.drafts.length > 0 && (
        <div style={{ marginTop: '16px' }}>
          <div style={{
            fontSize: '12px',
            fontWeight: 600,
            color: 'var(--text-secondary)',
            marginBottom: '12px',
            textTransform: 'uppercase',
            letterSpacing: '0.5px'
          }}>
            Draft Evolution
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {evolution.drafts.map((draft, idx) => {
              const greenLights = draft.strikes.filter(s => s.signal === 'GREEN_LIGHT').length
              const yellowLights = draft.strikes.filter(s => s.signal === 'YELLOW_LIGHT').length
              const redLights = draft.strikes.filter(s => s.signal === 'RED_LIGHT').length
              const totalStrikes = draft.strikes.length || 1
              const rejectionRisk = Math.round(((yellowLights * 0.5 + redLights) / totalStrikes) * 100)

              return (
                <div
                  key={idx}
                  className="card"
                  style={{
                    padding: '14px 18px',
                    borderLeft: `4px solid ${getSignalColor(draft.finalSignal || undefined)}`
                  }}
                >
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    marginBottom: '8px'
                  }}>
                    <span style={{
                      fontFamily: 'var(--font-mono)',
                      fontWeight: 600,
                      fontSize: '14px',
                      color: 'var(--text-primary)'
                    }}>
                      v{draft.version}
                    </span>
                    <span style={{
                      padding: '3px 10px',
                      background: getSignalColor(draft.finalSignal || undefined),
                      color: 'white',
                      borderRadius: '12px',
                      fontSize: '10px',
                      fontWeight: 600,
                      textTransform: 'uppercase'
                    }}>
                      {draft.finalSignal?.replace('_', ' ') || 'IN PROGRESS'}
                    </span>

                    {/* Rejection Risk Indicator */}
                    {draft.strikes.length > 0 && (
                      <div style={{
                        marginLeft: 'auto',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px'
                      }}>
                        <div style={{
                          width: '50px',
                          height: '6px',
                          backgroundColor: 'var(--bg-hover)',
                          borderRadius: '3px',
                          overflow: 'hidden'
                        }}>
                          <div style={{
                            width: `${100 - rejectionRisk}%`,
                            height: '100%',
                            backgroundColor: rejectionRisk > 70 ? 'var(--error)' :
                                           rejectionRisk > 40 ? 'var(--warning)' : 'var(--success)',
                            transition: 'width 0.3s ease'
                          }} />
                        </div>
                        <span style={{
                          fontSize: '11px',
                          color: rejectionRisk > 70 ? 'var(--error)' :
                                 rejectionRisk > 40 ? 'var(--warning)' : 'var(--success)',
                          fontWeight: 500
                        }}>
                          {100 - rejectionRisk}% safe
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Strike summary */}
                  {draft.strikes.length > 0 && (
                    <div style={{
                      display: 'flex',
                      gap: '12px',
                      fontSize: '11px',
                      color: 'var(--text-tertiary)',
                      marginBottom: draft.pivotReason ? '8px' : '0'
                    }}>
                      <span>{greenLights} ✓</span>
                      <span>{yellowLights} ⚠</span>
                      <span>{redLights} ✗</span>
                      <span style={{ marginLeft: '8px' }}>{draft.strikes.length} total strikes</span>
                    </div>
                  )}

                  {draft.pivotReason && (
                    <div style={{
                      fontSize: '12px',
                      color: 'var(--error-light)',
                      padding: '8px 12px',
                      background: 'var(--error-dim)',
                      borderRadius: '6px',
                      marginTop: '8px'
                    }}>
                      <strong>Pivot reason:</strong> {draft.pivotReason}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

export default ValidationProgress

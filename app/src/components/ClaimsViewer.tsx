import { useState } from 'react'
import type { ClaimsData, DisplayClaim } from '../types'
import { highlightLegalTerms } from '../utils'

function ClaimsViewer({ claimsJson }: { claimsJson: string }) {
  const [expandedGroups, setExpandedGroups] = useState<Set<number>>(new Set())
  let claims: DisplayClaim[] = []

  try {
    const data: ClaimsData = JSON.parse(claimsJson)

    if (data.independentClaims) {
      for (const claim of data.independentClaims) {
        const fullText = `${claim.preamble}, ${claim.transition}:\n${claim.body.map((b, i) => `  (${String.fromCharCode(97 + i)}) ${b}`).join('\n')}`
        claims.push({
          id: `ind-${claim.claimNumber}`,
          type: 'independent',
          claimNumber: claim.claimNumber,
          text: fullText
        })
      }
    }

    if (data.dependentClaims) {
      for (const claim of data.dependentClaims) {
        claims.push({
          id: `dep-${claim.claimNumber}`,
          type: 'dependent',
          claimNumber: claim.claimNumber,
          text: claim.text,
          parentClaim: claim.parentClaim
        })
      }
    }

    claims.sort((a, b) => a.claimNumber - b.claimNumber)
  } catch {
    return (
      <div style={{ color: 'var(--error)', padding: '20px' }}>
        Failed to parse claims data
      </div>
    )
  }

  if (claims.length === 0) {
    return (
      <div style={{ color: 'var(--text-secondary)', padding: '20px', textAlign: 'center' }}>
        No claims found in the data
      </div>
    )
  }

  const independentClaims = claims.filter(c => c.type === 'independent')
  const dependentClaims = claims.filter(c => c.type === 'dependent')

  const getDependentsForClaim = (claimNumber: number): DisplayClaim[] => {
    return dependentClaims.filter(c => c.parentClaim === claimNumber)
  }

  const toggleGroup = (claimNumber: number) => {
    const newExpanded = new Set(expandedGroups)
    if (newExpanded.has(claimNumber)) {
      newExpanded.delete(claimNumber)
    } else {
      newExpanded.add(claimNumber)
    }
    setExpandedGroups(newExpanded)
  }

  const scrollToClaim = (claimNumber: number) => {
    const element = document.getElementById(`claim-${claimNumber}`)
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  return (
    <div>
      {/* Header with stats and jump-to dropdown */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: '16px',
        flexWrap: 'wrap',
        gap: '12px'
      }}>
        <div style={{ color: 'var(--text-secondary)', fontSize: '13px' }}>
          {independentClaims.length} independent claims, {dependentClaims.length} dependent claims
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: '12px', color: 'var(--text-tertiary)' }}>Jump to:</span>
          <select
            onChange={(e) => {
              const val = e.target.value
              if (val) {
                scrollToClaim(parseInt(val))
                e.target.value = ''
              }
            }}
            defaultValue=""
            style={{
              padding: '6px 10px',
              background: 'var(--bg-elevated)',
              border: '1px solid var(--border)',
              borderRadius: '6px',
              color: 'var(--text-primary)',
              fontSize: '12px',
              cursor: 'pointer',
              minWidth: '120px'
            }}
          >
            <option value="" disabled>Select claim...</option>
            {claims.map(c => (
              <option key={c.id} value={c.claimNumber}>
                Claim {c.claimNumber} ({c.type === 'independent' ? 'Ind' : 'Dep'})
              </option>
            ))}
          </select>
        </div>
      </div>

      {independentClaims.map((claim) => {
        const dependents = getDependentsForClaim(claim.claimNumber)
        const isExpanded = expandedGroups.has(claim.claimNumber)

        return (
          <div key={claim.id} id={`claim-${claim.claimNumber}`} style={{ marginBottom: '24px' }}>
            {/* Independent Claim */}
            <div className="card" style={{
              padding: '0',
              borderRadius: dependents.length > 0 ? '12px 12px 0 0' : '12px',
              borderLeft: '4px solid var(--accent)',
              overflow: 'hidden'
            }}>
              {/* Sticky Header */}
              <div className="claim-header-sticky" style={{
                padding: '12px 16px',
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                background: 'var(--bg-surface)'
              }}>
                <span style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: '14px',
                  fontWeight: 600,
                  color: 'var(--accent)'
                }}>
                  Claim {claim.claimNumber}
                </span>
                <span style={{
                  padding: '3px 10px',
                  background: 'var(--accent-dim)',
                  color: 'var(--accent)',
                  borderRadius: '12px',
                  fontSize: '10px',
                  fontWeight: 600,
                  textTransform: 'uppercase'
                }}>
                  Independent
                </span>
                {dependents.length > 0 && (
                  <button
                    onClick={() => toggleGroup(claim.claimNumber)}
                    style={{
                      marginLeft: 'auto',
                      padding: '6px 12px',
                      background: 'var(--bg-elevated)',
                      border: '1px solid var(--border)',
                      borderRadius: '6px',
                      fontSize: '11px',
                      color: 'var(--text-secondary)',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px'
                    }}
                  >
                    <span style={{
                      transform: isExpanded ? 'rotate(90deg)' : 'rotate(0deg)',
                      transition: 'transform 0.2s',
                      display: 'inline-block'
                    }}>▶</span>
                    {dependents.length} dependent{dependents.length > 1 ? 's' : ''}
                  </button>
                )}
              </div>
              {/* Claim Body */}
              <div className="claims-text" style={{
                padding: '16px 20px',
                lineHeight: '1.8',
                color: 'var(--text-primary)',
                whiteSpace: 'pre-wrap',
                maxWidth: '720px'
              }}>
                {highlightLegalTerms(claim.text)}
              </div>
            </div>

            {/* Dependent Claims - nested under parent */}
            {dependents.length > 0 && isExpanded && (
              <div style={{
                borderLeft: '4px solid var(--border)',
                marginLeft: '20px',
                background: 'var(--bg-surface)',
                borderRadius: '0 0 12px 12px'
              }}>
                {dependents.map((dep, idx) => (
                  <div
                    key={dep.id}
                    id={`claim-${dep.claimNumber}`}
                    style={{
                      padding: '14px 20px',
                      borderTop: idx > 0 ? '1px solid var(--border-subtle)' : 'none'
                    }}
                  >
                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      marginBottom: '10px'
                    }}>
                      <span style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: '13px',
                        fontWeight: 600,
                        color: 'var(--text-secondary)'
                      }}>
                        Claim {dep.claimNumber}
                      </span>
                      <span style={{
                        padding: '3px 10px',
                        background: 'var(--bg-elevated)',
                        color: 'var(--text-tertiary)',
                        borderRadius: '12px',
                        fontSize: '10px',
                        fontWeight: 600,
                        textTransform: 'uppercase'
                      }}>
                        Dependent
                      </span>
                      <span style={{
                        fontSize: '11px',
                        color: 'var(--text-tertiary)'
                      }}>
                        → Claim {claim.claimNumber}
                      </span>
                    </div>
                    <div className="claims-text" style={{
                      lineHeight: '1.7',
                      color: 'var(--text-primary)',
                      whiteSpace: 'pre-wrap',
                      maxWidth: '680px'
                    }}>
                      {highlightLegalTerms(dep.text)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

export default ClaimsViewer

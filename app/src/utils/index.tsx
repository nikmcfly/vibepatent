import type { Signal } from '../types'
import { STATUS_LABELS, LEGAL_TERMS } from '../constants'

export function getTimeAgo(dateStr: string): string {
  const date = new Date(dateStr)
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffMins = Math.floor(diffMs / 60000)
  const diffHours = Math.floor(diffMs / 3600000)
  const diffDays = Math.floor(diffMs / 86400000)

  if (diffMins < 1) return 'Just now'
  if (diffMins < 60) return `${diffMins}m ago`
  if (diffHours < 24) return `${diffHours}h ago`
  if (diffDays < 7) return `${diffDays}d ago`
  return date.toLocaleDateString()
}

export function generateProjectName(thesis: string): string {
  const cleaned = thesis.replace(/^(a|an|the)\s+/i, '').trim()
  const words = cleaned.split(/\s+/).slice(0, 5)
  const name = words.join(' ')
  return name.length > 30 ? name.slice(0, 27) + '...' : name
}

export function highlightLegalTerms(text: string): JSX.Element {
  const regex = new RegExp(`\\b(${LEGAL_TERMS.join('|')})\\b`, 'gi')
  const parts = text.split(regex)

  return (
    <>
      {parts.map((part, i) =>
        LEGAL_TERMS.some(t => t.toLowerCase() === part.toLowerCase()) ? (
          <span key={i} className="legal-term">{part}</span>
        ) : part
      )}
    </>
  )
}

export function getStatusLabel(status?: string, currentPhase?: string): { label: string; color: string; dotClass: string } {
  if (currentPhase && STATUS_LABELS[currentPhase]) {
    return STATUS_LABELS[currentPhase]
  }
  if (status && STATUS_LABELS[status]) {
    return STATUS_LABELS[status]
  }
  return { label: 'Draft', color: 'var(--text-secondary)', dotClass: 'paused' }
}

export function getSignalColor(signal: Signal | string | undefined): string {
  switch (signal) {
    case 'GREEN_LIGHT':
    case 'PASSED':
      return 'var(--success)'
    case 'YELLOW_LIGHT':
    case 'FLAGGED':
      return 'var(--warning)'
    case 'RED_LIGHT':
    case 'REJECTED':
      return 'var(--error)'
    default:
      return 'var(--text-secondary)'
  }
}

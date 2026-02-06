import { getStatusLabel } from '../utils'

export function StatusDot({ status, showLabel = false }: { status: string; showLabel?: boolean }) {
  const { dotClass, label } = getStatusLabel(status)
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }} title={label}>
      <span className={`status-dot ${dotClass}`} />
      {showLabel && <span style={{ fontSize: '10px', color: 'var(--text-secondary)' }}>{label}</span>}
    </div>
  )
}

export default StatusDot

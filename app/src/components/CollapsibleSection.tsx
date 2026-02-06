function CollapsibleSection({
  title,
  icon,
  color,
  expanded,
  onToggle,
  completed,
  preview,
  children
}: {
  title: string
  icon: string
  color: string
  expanded: boolean
  onToggle: () => void
  completed?: boolean
  preview?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <div style={{ marginBottom: '12px' }}>
      <button
        onClick={onToggle}
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          padding: '12px',
          background: expanded ? 'var(--bg-secondary)' : 'transparent',
          border: '1px solid var(--border)',
          borderRadius: expanded ? '8px 8px 0 0' : '8px',
          cursor: 'pointer',
          textAlign: 'left'
        }}
      >
        <div style={{
          width: '28px',
          height: '28px',
          borderRadius: '50%',
          background: completed ? 'var(--success)' : color,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: '12px',
          color: 'white',
          flexShrink: 0
        }}>
          {completed ? '✓' : icon}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <span style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-primary)' }}>
            {title}
          </span>
          {!expanded && preview && (
            <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '4px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {preview}
            </div>
          )}
        </div>
        <span style={{ fontSize: '16px', color: 'var(--text-secondary)', transform: expanded ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }}>
          ▼
        </span>
      </button>
      {expanded && (
        <div style={{
          padding: '16px',
          background: 'var(--bg-secondary)',
          borderRadius: '0 0 8px 8px',
          border: '1px solid var(--border)',
          borderTop: 'none'
        }}>
          {children}
        </div>
      )}
    </div>
  )
}

export default CollapsibleSection

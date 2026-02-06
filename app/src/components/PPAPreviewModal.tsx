import React from 'react'

function PPAPreviewModal({
  ppaContent,
  ppaPath,
  onClose
}: {
  ppaContent: string
  ppaPath: string | null
  onClose: () => void
}) {
  // Helper to render inline markdown (bold, italic)
  const renderInline = (text: string): React.ReactNode => {
    const parts: React.ReactNode[] = []
    let remaining = text
    let key = 0

    while (remaining.length > 0) {
      // Bold: **text**
      const boldMatch = remaining.match(/\*\*(.+?)\*\*/)
      if (boldMatch && boldMatch.index !== undefined) {
        if (boldMatch.index > 0) {
          parts.push(remaining.slice(0, boldMatch.index))
        }
        parts.push(<strong key={key++}>{boldMatch[1]}</strong>)
        remaining = remaining.slice(boldMatch.index + boldMatch[0].length)
        continue
      }
      // Italic: *text*
      const italicMatch = remaining.match(/\*(.+?)\*/)
      if (italicMatch && italicMatch.index !== undefined) {
        if (italicMatch.index > 0) {
          parts.push(remaining.slice(0, italicMatch.index))
        }
        parts.push(<em key={key++}>{italicMatch[1]}</em>)
        remaining = remaining.slice(italicMatch.index + italicMatch[0].length)
        continue
      }
      parts.push(remaining)
      break
    }
    return parts.length === 1 ? parts[0] : parts
  }

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: 'rgba(0, 0, 0, 0.7)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
        padding: '20px'
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: 'var(--bg-primary)',
          borderRadius: '12px',
          width: '90%',
          maxWidth: '900px',
          height: '85vh',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          boxShadow: '0 20px 60px rgba(0, 0, 0, 0.5)'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div style={{
          padding: '16px 20px',
          borderBottom: '1px solid var(--border)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          background: 'var(--bg-secondary)'
        }}>
          <h2 style={{ margin: 0, fontSize: '16px', fontWeight: 600 }}>
            Provisional Patent Application Draft
          </h2>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              onClick={() => {
                if (ppaContent) {
                  navigator.clipboard.writeText(ppaContent)
                  alert('Copied to clipboard!')
                }
              }}
              style={{
                padding: '6px 12px',
                background: 'var(--bg-tertiary)',
                color: 'var(--text-primary)',
                borderRadius: '6px',
                fontSize: '12px',
                fontWeight: 500,
                border: '1px solid var(--border)',
                cursor: 'pointer'
              }}
            >
              Copy
            </button>
            {ppaPath && (
              <button
                onClick={() => {
                  if (window.electronAPI?.openPath && ppaPath) {
                    window.electronAPI.openPath(ppaPath)
                  }
                }}
                style={{
                  padding: '6px 12px',
                  background: 'var(--accent)',
                  color: 'white',
                  borderRadius: '6px',
                  fontSize: '12px',
                  fontWeight: 500,
                  border: 'none',
                  cursor: 'pointer'
                }}
              >
                Open File
              </button>
            )}
            <button
              onClick={onClose}
              style={{
                padding: '6px 12px',
                background: 'transparent',
                color: 'var(--text-secondary)',
                borderRadius: '6px',
                fontSize: '16px',
                fontWeight: 500,
                border: 'none',
                cursor: 'pointer'
              }}
            >
              ✕
            </button>
          </div>
        </div>

        {/* Content */}
        <div style={{
          flex: 1,
          overflow: 'auto',
          padding: '24px 32px',
          fontFamily: 'Georgia, serif',
          fontSize: '14px',
          lineHeight: '1.7',
          color: 'var(--text-primary)',
          whiteSpace: 'pre-wrap'
        }}>
          {ppaContent.split('\n').map((line, i) => {
            if (line.startsWith('# ')) {
              return <h1 key={i} style={{ fontSize: '24px', fontWeight: 700, marginTop: '24px', marginBottom: '16px', fontFamily: 'system-ui' }}>{renderInline(line.slice(2))}</h1>
            }
            if (line.startsWith('## ')) {
              return <h2 key={i} style={{ fontSize: '18px', fontWeight: 600, marginTop: '20px', marginBottom: '12px', fontFamily: 'system-ui', color: 'var(--accent)' }}>{renderInline(line.slice(3))}</h2>
            }
            if (line.startsWith('### ')) {
              return <h3 key={i} style={{ fontSize: '15px', fontWeight: 600, marginTop: '16px', marginBottom: '8px', fontFamily: 'system-ui' }}>{renderInline(line.slice(4))}</h3>
            }
            if (line.startsWith('---')) {
              return <hr key={i} style={{ border: 'none', borderTop: '1px solid var(--border)', margin: '24px 0' }} />
            }
            if (line.startsWith('> ')) {
              return <blockquote key={i} style={{ borderLeft: '3px solid var(--accent)', paddingLeft: '16px', margin: '12px 0', fontStyle: 'italic', color: 'var(--text-secondary)' }}>{renderInline(line.slice(2))}</blockquote>
            }
            if (line.trim() === '') {
              return <div key={i} style={{ height: '8px' }} />
            }
            return <p key={i} style={{ margin: '4px 0' }}>{renderInline(line)}</p>
          })}
        </div>

        {/* Footer */}
        <div style={{
          padding: '12px 20px',
          borderTop: '1px solid var(--border)',
          background: 'var(--bg-secondary)',
          fontSize: '11px',
          color: 'var(--text-secondary)',
          textAlign: 'center'
        }}>
          {ppaPath && <>Saved to: {ppaPath}</>}
        </div>
      </div>
    </div>
  )
}

export default PPAPreviewModal

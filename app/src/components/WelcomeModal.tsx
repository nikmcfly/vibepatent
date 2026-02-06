function WelcomeModal({ onClose, onGoToSettings, onViewDemo }: { onClose: () => void; onGoToSettings: () => void; onViewDemo: () => void }) {
  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      background: 'rgba(0, 0, 0, 0.7)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 9999
    }}>
      <div style={{
        background: 'var(--bg-secondary)',
        borderRadius: '16px',
        padding: '32px',
        maxWidth: '480px',
        width: '90%',
        border: '1px solid var(--border)',
        boxShadow: '0 20px 60px rgba(0, 0, 0, 0.4)'
      }}>
        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: '24px' }}>
          <div style={{ fontSize: '48px', marginBottom: '16px' }}>🚀</div>
          <h1 style={{ fontSize: '24px', fontWeight: 700, marginBottom: '8px', color: 'var(--text-primary)' }}>
            Welcome to VibePatent
          </h1>
          <p style={{ fontSize: '14px', color: 'var(--text-secondary)' }}>
            Your AI-powered provisional patent application generator
          </p>
        </div>

        {/* Steps */}
        <div style={{ marginBottom: '28px' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '16px', marginBottom: '16px' }}>
            <div style={{
              width: '32px',
              height: '32px',
              borderRadius: '50%',
              background: 'var(--accent)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'white',
              fontWeight: 600,
              fontSize: '14px',
              flexShrink: 0
            }}>1</div>
            <div>
              <div style={{ fontWeight: 600, fontSize: '14px', marginBottom: '4px', color: 'var(--text-primary)' }}>
                Describe your invention
              </div>
              <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                Tell us what makes your idea unique and innovative
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '16px', marginBottom: '16px' }}>
            <div style={{
              width: '32px',
              height: '32px',
              borderRadius: '50%',
              background: 'var(--accent)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'white',
              fontWeight: 600,
              fontSize: '14px',
              flexShrink: 0
            }}>2</div>
            <div>
              <div style={{ fontWeight: 600, fontSize: '14px', marginBottom: '4px', color: 'var(--text-primary)' }}>
                AI analyzes prior art
              </div>
              <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                We search patents, papers & web to find potential conflicts
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '16px' }}>
            <div style={{
              width: '32px',
              height: '32px',
              borderRadius: '50%',
              background: 'var(--accent)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'white',
              fontWeight: 600,
              fontSize: '14px',
              flexShrink: 0
            }}>3</div>
            <div>
              <div style={{ fontWeight: 600, fontSize: '14px', marginBottom: '4px', color: 'var(--text-primary)' }}>
                Get your PPA draft
              </div>
              <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                Receive validated patent claims ready for attorney review
              </div>
            </div>
          </div>
        </div>

        {/* Cost & Privacy notice */}
        <div style={{
          padding: '12px 16px',
          background: 'rgba(234, 179, 8, 0.1)',
          borderRadius: '8px',
          marginBottom: '24px',
          border: '1px solid rgba(234, 179, 8, 0.3)'
        }}>
          <div style={{ fontSize: '13px', color: 'var(--warning)', marginBottom: '8px' }}>
            <strong>Heads up:</strong> Each analysis costs ~$2-8 in API credits depending on depth.
          </div>
          <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
            Your invention data is sent to Anthropic, Perplexity, and Google APIs for analysis.
            All files stay on your computer. See Settings → Data & Privacy for details.
          </div>
        </div>

        {/* Buttons */}
        <div style={{ display: 'flex', gap: '12px', marginBottom: '16px' }}>
          <button
            onClick={onClose}
            style={{
              flex: 1,
              padding: '12px 20px',
              background: 'var(--bg-tertiary)',
              border: '1px solid var(--border)',
              borderRadius: '8px',
              fontSize: '14px',
              fontWeight: 500,
              color: 'var(--text-primary)',
              cursor: 'pointer'
            }}
          >
            Maybe Later
          </button>
          <button
            onClick={onGoToSettings}
            style={{
              flex: 1,
              padding: '12px 20px',
              background: 'var(--accent)',
              border: 'none',
              borderRadius: '8px',
              fontSize: '14px',
              fontWeight: 600,
              color: 'white',
              cursor: 'pointer'
            }}
          >
            Set Up API Keys →
          </button>
        </div>

        {/* Demo link */}
        <div style={{ textAlign: 'center' }}>
          <button
            onClick={onViewDemo}
            style={{
              padding: '8px 16px',
              background: 'transparent',
              border: 'none',
              fontSize: '13px',
              color: 'var(--text-secondary)',
              cursor: 'pointer',
              textDecoration: 'underline'
            }}
          >
            🍞 Or view a demo patent first
          </button>
        </div>
      </div>
    </div>
  )
}

export default WelcomeModal

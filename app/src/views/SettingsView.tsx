import React from 'react'
import { useApp } from '../hooks/useAppState'

function SettingsView() {
  const { state, dispatch, saveSettings } = useApp()

  const {
    agentStatus,
    anthropicKey, perplexityKey, geminiKey,
    testingAnthropicKey, testingPerplexityKey, testingGeminiKey,
    anthropicTestResult, perplexityTestResult, geminiTestResult,
    maxDrafts, maxStrikes, maxRetries
  } = state

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', background: 'var(--bg-primary)', overflow: 'hidden' }}>
      <nav style={{
        display: 'flex', alignItems: 'center', padding: '0 20px', paddingLeft: '80px',
        height: '48px', flexShrink: 0, borderBottom: '1px solid var(--border)',
        background: 'var(--bg-secondary)', WebkitAppRegion: 'drag'
      } as React.CSSProperties}>
        <button onClick={() => dispatch({ type: 'SET_VIEW', view: 'home' })} style={{
          padding: '6px 12px', background: 'var(--bg-tertiary)', borderRadius: '6px',
          fontSize: '13px', color: 'var(--text-primary)', marginRight: '16px',
          WebkitAppRegion: 'no-drag'
        } as React.CSSProperties}>
          Back
        </button>
        <div style={{ fontWeight: 600 }}>Settings</div>
      </nav>

      <div style={{ flex: 1, overflowY: 'auto', padding: '32px', paddingBottom: '60px' }}>
      <div style={{ maxWidth: '600px', margin: '0 auto' }}>
        <div style={{
          background: 'var(--bg-secondary)', borderRadius: '16px',
          padding: '24px', border: '1px solid var(--border)'
        }}>
          <h2 style={{ fontSize: '16px', marginBottom: '20px' }}>API Keys</h2>

          {/* Anthropic API Key */}
          <div style={{ marginBottom: '20px' }}>
            <label style={{ display: 'block', fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '8px' }}>
              Anthropic API Key
              {agentStatus?.config?.anthropicConfigured && (
                <span style={{ marginLeft: '8px', padding: '2px 8px', background: 'var(--success-dim)', color: 'var(--success)', borderRadius: '10px', fontSize: '10px', fontWeight: 600 }}>✓ Connected</span>
              )}
            </label>
            <div style={{ display: 'flex', gap: '8px' }}>
              <input type="password" value={anthropicKey}
                onChange={(e) => dispatch({ type: 'SET_API_KEY', provider: 'anthropic', key: e.target.value })}
                placeholder="sk-ant-..."
                style={{ flex: 1, padding: '12px', background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--text-primary)', fontSize: '14px', fontFamily: 'var(--font-mono)' }}
              />
              <button
                onClick={async () => {
                  if (!anthropicKey) return
                  dispatch({ type: 'SET_TESTING', provider: 'anthropic', testing: true })
                  dispatch({ type: 'SET_TEST_RESULT', provider: 'anthropic', result: null })
                  try {
                    const result = await window.electronAPI?.sendCommand('config:test-anthropic', { key: anthropicKey })
                    dispatch({ type: 'SET_TEST_RESULT', provider: 'anthropic', result: result ?? null })
                    if (result?.success) { await saveSettings() }
                  } catch (e) {
                    dispatch({ type: 'SET_TEST_RESULT', provider: 'anthropic', result: { success: false, error: String(e) } })
                  } finally {
                    dispatch({ type: 'SET_TESTING', provider: 'anthropic', testing: false })
                  }
                }}
                disabled={!anthropicKey || testingAnthropicKey}
                style={{
                  padding: '12px 16px',
                  background: anthropicTestResult?.success ? 'var(--success-dim)' : anthropicTestResult?.error ? 'var(--error-dim)' : 'var(--bg-elevated)',
                  border: `1px solid ${anthropicTestResult?.success ? 'var(--success)' : anthropicTestResult?.error ? 'var(--error)' : 'var(--border)'}`,
                  borderRadius: '8px',
                  color: anthropicTestResult?.success ? 'var(--success)' : anthropicTestResult?.error ? 'var(--error)' : anthropicKey ? 'var(--text-primary)' : 'var(--text-tertiary)',
                  fontSize: '13px', cursor: anthropicKey && !testingAnthropicKey ? 'pointer' : 'not-allowed', minWidth: '70px'
                }}
              >
                {testingAnthropicKey ? '...' : anthropicTestResult?.success ? '✓ Valid' : anthropicTestResult?.error ? '✗ Invalid' : 'Test'}
              </button>
            </div>
            {anthropicTestResult?.error && (
              <div style={{ fontSize: '11px', color: 'var(--error)', marginTop: '6px' }}>{anthropicTestResult.error}</div>
            )}
          </div>

          {/* Perplexity API Key */}
          <div style={{ marginBottom: '20px' }}>
            <label style={{ display: 'block', fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '8px' }}>
              Perplexity API Key
              {agentStatus?.config.perplexityConfigured && (
                <span style={{ marginLeft: '8px', padding: '2px 8px', background: 'var(--success-dim)', color: 'var(--success)', borderRadius: '10px', fontSize: '10px', fontWeight: 600 }}>✓ Connected</span>
              )}
              <span style={{ fontSize: '11px', marginLeft: '8px', color: 'var(--text-tertiary)' }}>(Optional)</span>
            </label>
            <div style={{ display: 'flex', gap: '8px' }}>
              <input type="password" value={perplexityKey}
                onChange={(e) => dispatch({ type: 'SET_API_KEY', provider: 'perplexity', key: e.target.value })}
                placeholder="pplx-..."
                style={{ flex: 1, padding: '12px', background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--text-primary)', fontSize: '14px', fontFamily: 'var(--font-mono)' }}
              />
              <button
                onClick={async () => {
                  if (!perplexityKey) return
                  dispatch({ type: 'SET_TESTING', provider: 'perplexity', testing: true })
                  dispatch({ type: 'SET_TEST_RESULT', provider: 'perplexity', result: null })
                  try {
                    const result = await window.electronAPI?.sendCommand('config:test-perplexity', { key: perplexityKey })
                    dispatch({ type: 'SET_TEST_RESULT', provider: 'perplexity', result: result ?? null })
                    if (result?.success) { await saveSettings() }
                  } catch (e) {
                    dispatch({ type: 'SET_TEST_RESULT', provider: 'perplexity', result: { success: false, error: String(e) } })
                  } finally {
                    dispatch({ type: 'SET_TESTING', provider: 'perplexity', testing: false })
                  }
                }}
                disabled={!perplexityKey || testingPerplexityKey}
                style={{
                  padding: '12px 16px',
                  background: perplexityTestResult?.success ? 'var(--success-dim)' : perplexityTestResult?.error ? 'var(--error-dim)' : 'var(--bg-elevated)',
                  border: `1px solid ${perplexityTestResult?.success ? 'var(--success)' : perplexityTestResult?.error ? 'var(--error)' : 'var(--border)'}`,
                  borderRadius: '8px',
                  color: perplexityTestResult?.success ? 'var(--success)' : perplexityTestResult?.error ? 'var(--error)' : perplexityKey ? 'var(--text-primary)' : 'var(--text-tertiary)',
                  fontSize: '13px', cursor: perplexityKey && !testingPerplexityKey ? 'pointer' : 'not-allowed', minWidth: '70px'
                }}
              >
                {testingPerplexityKey ? '...' : perplexityTestResult?.success ? '✓ Valid' : perplexityTestResult?.error ? '✗ Invalid' : 'Test'}
              </button>
            </div>
            {perplexityTestResult?.error && (
              <div style={{ fontSize: '11px', color: 'var(--error)', marginTop: '6px' }}>{perplexityTestResult.error}</div>
            )}
          </div>

          {/* Gemini API Key */}
          <div style={{ marginBottom: '24px' }}>
            <label style={{ display: 'block', fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '8px' }}>
              Gemini API Key
              {agentStatus?.config.geminiConfigured && (
                <span style={{ marginLeft: '8px', padding: '2px 8px', background: 'var(--success-dim)', color: 'var(--success)', borderRadius: '10px', fontSize: '10px', fontWeight: 600 }}>✓ Connected</span>
              )}
              <span style={{ fontSize: '11px', marginLeft: '8px', color: 'var(--text-tertiary)' }}>For large-context threat analysis (Optional)</span>
            </label>
            <div style={{ display: 'flex', gap: '8px' }}>
              <input type="password" value={geminiKey}
                onChange={(e) => dispatch({ type: 'SET_API_KEY', provider: 'gemini', key: e.target.value })}
                placeholder="AIza..."
                style={{ flex: 1, padding: '12px', background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--text-primary)', fontSize: '14px', fontFamily: 'var(--font-mono)' }}
              />
              <button
                onClick={async () => {
                  if (!geminiKey) return
                  dispatch({ type: 'SET_TESTING', provider: 'gemini', testing: true })
                  dispatch({ type: 'SET_TEST_RESULT', provider: 'gemini', result: null })
                  try {
                    const result = await window.electronAPI?.sendCommand('config:test-gemini', { key: geminiKey })
                    dispatch({ type: 'SET_TEST_RESULT', provider: 'gemini', result: result ?? null })
                    if (result?.success) { await saveSettings() }
                  } catch {
                    dispatch({ type: 'SET_TEST_RESULT', provider: 'gemini', result: { success: false, error: 'Test failed' } })
                  } finally {
                    dispatch({ type: 'SET_TESTING', provider: 'gemini', testing: false })
                  }
                }}
                disabled={!geminiKey || testingGeminiKey}
                style={{
                  padding: '12px 16px',
                  background: geminiTestResult?.success ? 'var(--success-dim)' : geminiTestResult?.error ? 'var(--error-dim)' : 'var(--bg-elevated)',
                  border: `1px solid ${geminiTestResult?.success ? 'var(--success)' : geminiTestResult?.error ? 'var(--error)' : 'var(--border)'}`,
                  borderRadius: '8px',
                  color: geminiTestResult?.success ? 'var(--success)' : geminiTestResult?.error ? 'var(--error)' : geminiKey ? 'var(--text-primary)' : 'var(--text-tertiary)',
                  fontSize: '13px', cursor: geminiKey && !testingGeminiKey ? 'pointer' : 'not-allowed', minWidth: '70px'
                }}
              >
                {testingGeminiKey ? '...' : geminiTestResult?.success ? '✓ Valid' : geminiTestResult?.error ? '✗ Invalid' : 'Test'}
              </button>
            </div>
            {geminiTestResult?.error && (
              <div style={{ fontSize: '11px', color: 'var(--error)', marginTop: '6px' }}>{geminiTestResult.error}</div>
            )}
          </div>

          <button
            onClick={saveSettings}
            style={{
              width: '100%', padding: '14px', background: 'var(--accent)', color: 'white',
              borderRadius: '10px', fontSize: '15px', fontWeight: 500, border: 'none', cursor: 'pointer'
            }}
          >
            Save All Settings
          </button>
        </div>

        {/* Validation Limits */}
        <div style={{ background: 'var(--bg-secondary)', borderRadius: '16px', padding: '24px', border: '1px solid var(--border)', marginTop: '24px' }}>
          <h2 style={{ fontSize: '16px', marginBottom: '8px' }}>Validation Limits</h2>
          <p style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '20px' }}>
            Control how many iterations the patent validation process will run.
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '16px', marginBottom: '20px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '8px' }}>Max Drafts</label>
              <input type="number" min={1} max={20} value={maxDrafts}
                onChange={(e) => dispatch({ type: 'SET_VALIDATION_CONFIG', maxDrafts: Number(e.target.value), maxStrikes, maxRetries })}
                style={{ width: '100%', padding: '10px', background: 'var(--bg-tertiary)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--text-primary)', fontSize: '14px', textAlign: 'center' }}
              />
              <div style={{ fontSize: '10px', color: 'var(--text-secondary)', marginTop: '4px', textAlign: 'center' }}>Pivot attempts</div>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '8px' }}>Max Strikes</label>
              <input type="number" min={1} max={10} value={maxStrikes}
                onChange={(e) => dispatch({ type: 'SET_VALIDATION_CONFIG', maxDrafts, maxStrikes: Number(e.target.value), maxRetries })}
                style={{ width: '100%', padding: '10px', background: 'var(--bg-tertiary)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--text-primary)', fontSize: '14px', textAlign: 'center' }}
              />
              <div style={{ fontSize: '10px', color: 'var(--text-secondary)', marginTop: '4px', textAlign: 'center' }}>Per draft</div>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '8px' }}>Max Retries</label>
              <input type="number" min={1} max={5} value={maxRetries}
                onChange={(e) => dispatch({ type: 'SET_VALIDATION_CONFIG', maxDrafts, maxStrikes, maxRetries: Number(e.target.value) })}
                style={{ width: '100%', padding: '10px', background: 'var(--bg-tertiary)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--text-primary)', fontSize: '14px', textAlign: 'center' }}
              />
              <div style={{ fontSize: '10px', color: 'var(--text-secondary)', marginTop: '4px', textAlign: 'center' }}>Per strike</div>
            </div>
          </div>

          <div style={{ padding: '12px', background: 'var(--bg-tertiary)', borderRadius: '8px', fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '16px' }}>
            <strong>Max API calls estimate:</strong> ~{maxDrafts * maxStrikes * maxRetries * 2} calls
            <br />
            <span style={{ fontSize: '11px', opacity: 0.8 }}>
              Worst case: {maxDrafts} drafts × {maxStrikes} strikes × {maxRetries} retries × 2 (examiner + architect)
            </span>
          </div>

          <button
            onClick={async () => {
              if (window.electronAPI?.sendCommand) {
                await window.electronAPI.sendCommand('killchain:configure', {
                  limits: { maxDrafts, maxStrikes, maxRetriesPerStrike: maxRetries }
                })
                alert('Limits saved!')
              }
            }}
            style={{
              width: '100%', padding: '12px', background: 'var(--bg-tertiary)',
              border: '1px solid var(--border)', color: 'var(--text-primary)',
              borderRadius: '8px', fontSize: '13px', fontWeight: 500
            }}
          >
            Apply Limits
          </button>
        </div>

        {agentStatus && (
          <div style={{ background: 'var(--bg-secondary)', borderRadius: '16px', padding: '24px', border: '1px solid var(--border)', marginTop: '24px' }}>
            <h2 style={{ fontSize: '16px', marginBottom: '16px' }}>Storage</h2>
            <code style={{ display: 'block', background: 'var(--bg-tertiary)', padding: '12px', borderRadius: '8px', fontSize: '13px', wordBreak: 'break-all' }}>
              {agentStatus.vault.path}
            </code>
          </div>
        )}

        {/* Data & Privacy */}
        <div style={{ background: 'var(--bg-secondary)', borderRadius: '16px', padding: '24px', border: '1px solid var(--border)', marginTop: '24px' }}>
          <h2 style={{ fontSize: '16px', marginBottom: '16px' }}>Data & Privacy</h2>

          <div style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.7 }}>
            <p style={{ marginBottom: '16px' }}>
              <strong style={{ color: 'var(--text-primary)' }}>Your data stays local.</strong> All project files, drafts, and analysis results are stored only on your computer in the Vault folder above. We don't have servers and don't collect your invention data.
            </p>

            <p style={{ marginBottom: '16px' }}>
              <strong style={{ color: 'var(--text-primary)' }}>API calls to third parties.</strong> When you run an analysis, your invention description is sent to:
            </p>

            <ul style={{ marginLeft: '20px', marginBottom: '16px' }}>
              <li style={{ marginBottom: '12px' }}>
                <strong>Anthropic (Claude API)</strong> — thesis analysis, claim drafting, validation.
                <br />
                <span style={{ fontSize: '12px' }}>
                  <span style={{ color: 'var(--success)' }}>✓ NOT used for training.</span> Retained 7-30 days for abuse monitoring only.
                </span>
                <br />
                <a href="https://www.anthropic.com/legal/commercial-terms" target="_blank" rel="noopener" style={{ color: 'var(--accent)', fontSize: '11px' }}>Commercial Terms</a>
              </li>
              <li style={{ marginBottom: '12px' }}>
                <strong>Perplexity (Sonar API)</strong> — prior art web search.
                <br />
                <span style={{ fontSize: '12px' }}>
                  <span style={{ color: 'var(--success)' }}>✓ Zero data retention. NOT used for training.</span>
                </span>
                <br />
                <a href="https://docs.perplexity.ai/guides/privacy-security" target="_blank" rel="noopener" style={{ color: 'var(--accent)', fontSize: '11px' }}>Privacy & Security</a>
              </li>
              <li style={{ marginBottom: '12px' }}>
                <strong>Google (Gemini API)</strong> — large-context threat analysis (optional).
                <br />
                <span style={{ fontSize: '12px' }}>
                  <span style={{ color: 'var(--warning)' }}>⚠ Free tier: MAY be used for training.</span> Retained 55 days, human review possible.
                  <br />
                  <span style={{ color: 'var(--success)' }}>✓ Paid tier: NOT used for training.</span>
                </span>
                <br />
                <a href="https://ai.google.dev/gemini-api/terms" target="_blank" rel="noopener" style={{ color: 'var(--accent)', fontSize: '11px' }}>API Terms</a>
              </li>
            </ul>

            <div style={{ padding: '12px', background: 'rgba(234, 179, 8, 0.1)', borderRadius: '8px', border: '1px solid rgba(234, 179, 8, 0.3)', fontSize: '12px', color: 'var(--warning)' }}>
              <strong>Note:</strong> If using Gemini free tier, your invention data may be reviewed by humans and used for model training. Consider a paid Gemini plan or skip Gemini for confidential inventions. Policies change — verify current terms before submitting sensitive data.
            </div>
          </div>
        </div>
      </div>
      </div>
    </div>
  )
}

export default SettingsView

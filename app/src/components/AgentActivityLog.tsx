import { useMemo, memo } from 'react'
import type { WorkflowEvent, AgentActivity } from '../types'

const AgentActivityLog = memo(function AgentActivityLog({ events }: { events: WorkflowEvent[] }) {
  const agentIcons: Record<string, string> = {
    Investigator: '🔍',
    Examiner: '⚖️',
    Architect: '📐',
    System: '⚙'
  }

  const activities = useMemo(() => {
    const result: AgentActivity[] = []
    for (const event of events.slice(-50)) {
      let activity: AgentActivity | null = null

      if (event.event === 'phase:start') {
        const phase = (event.data as { phase?: string }).phase
        activity = {
          agent: 'System',
          action: `Starting ${phase?.replace(/_/g, ' ').toLowerCase()}`,
          status: 'running',
          timestamp: event.timestamp
        }
      } else if (event.event === 'search:start') {
        activity = {
          agent: 'Investigator',
          action: 'searching',
          target: (event.data as { source?: string }).source,
          status: 'running',
          timestamp: event.timestamp
        }
      } else if (event.event === 'search:complete') {
        activity = {
          agent: 'Investigator',
          action: 'found results',
          target: `${(event.data as { count?: number }).count || 0} items`,
          status: 'complete',
          timestamp: event.timestamp
        }
      } else if (event.event === 'strike:start') {
        const data = event.data as { strike?: number; draft?: number }
        activity = {
          agent: 'Examiner',
          action: `running strike ${data.strike}`,
          target: `draft v${data.draft}`,
          status: 'running',
          timestamp: event.timestamp
        }
      } else if (event.event === 'strike:complete') {
        const data = event.data as { signal?: string; strike?: number }
        activity = {
          agent: 'Examiner',
          action: `strike ${data.strike}: ${data.signal?.replace('_', ' ')}`,
          status: data.signal === 'GREEN_LIGHT' ? 'complete' : 'error',
          timestamp: event.timestamp
        }
      } else if (event.event === 'claims:rewriting' || event.event === 'draft:start') {
        activity = {
          agent: 'Architect',
          action: 'revising claims',
          status: 'running',
          timestamp: event.timestamp
        }
      }

      if (activity) result.push(activity)
    }
    return result.slice(-15).reverse()
  }, [events])

  if (activities.length === 0) {
    return (
      <div className="card" style={{ padding: '16px' }}>
        <div style={{ fontSize: '13px', fontWeight: 600, marginBottom: '8px' }}>Agent Activity</div>
        <div style={{ fontSize: '12px', color: 'var(--text-tertiary)', textAlign: 'center', padding: '20px' }}>
          Waiting for activity...
        </div>
      </div>
    )
  }

  return (
    <div className="card" style={{ padding: '0' }}>
      <div style={{
        padding: '12px 16px',
        borderBottom: '1px solid var(--border)',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center'
      }}>
        <span style={{ fontWeight: 600, fontSize: '13px' }}>Agent Activity</span>
        <span style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>{activities.length} events</span>
      </div>
      <div className="agent-log" style={{ padding: '8px 16px', maxHeight: '200px', overflowY: 'auto' }}>
        {activities.map((a, i) => (
          <div key={i} className="agent-log-entry">
            <span>{agentIcons[a.agent]}</span>
            <span style={{ color: 'var(--accent)', fontWeight: 500 }}>{a.agent}</span>
            <span style={{ color: 'var(--text-secondary)' }}>{a.action}</span>
            {a.target && <span style={{ color: 'var(--text-tertiary)' }}>{a.target}</span>}
            {a.status === 'running' && (
              <span style={{
                width: 6,
                height: 6,
                borderRadius: '50%',
                backgroundColor: 'var(--success)',
                animation: 'pulse 1.5s infinite',
                marginLeft: 'auto'
              }} />
            )}
          </div>
        ))}
      </div>
    </div>
  )
})

export default AgentActivityLog

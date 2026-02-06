import { createRequire } from 'module'
const require = createRequire(import.meta.url)
const { extractJSON, KillChain } = require('./kill-chain')

describe('extractJSON', () => {
  it('returns null for null input', () => {
    expect(extractJSON(null)).toBeNull()
  })

  it('returns undefined for undefined input', () => {
    expect(extractJSON(undefined)).toBeUndefined()
  })

  it('returns trimmed string for plain JSON', () => {
    expect(extractJSON('  {"key": "value"}  ')).toBe('{"key": "value"}')
  })

  it('strips ```json wrapper', () => {
    const input = '```json\n{"key": "value"}\n```'
    expect(extractJSON(input)).toBe('{"key": "value"}')
  })

  it('strips ``` wrapper without json tag', () => {
    const input = '```\n{"key": "value"}\n```'
    expect(extractJSON(input)).toBe('{"key": "value"}')
  })

  it('handles surrounding text with code block', () => {
    const input = 'Here is the result:\n```json\n{"key": "value"}\n```\nDone.'
    expect(extractJSON(input)).toBe('{"key": "value"}')
  })
})

describe('KillChain cost estimation', () => {
  // We test _estimateTotalCost and _checkCostLimit by creating a minimal
  // KillChain-like object with the same methods and state shape,
  // since the constructor requires many dependencies.

  function createCostTracker(limits = {}, usage = {}) {
    const tracker = Object.create(KillChain.prototype)
    tracker.limits = { maxCostUSD: null, ...limits }
    tracker.apiUsage = {
      anthropic: { calls: 0, inputTokens: 0, outputTokens: 0 },
      perplexity: { calls: 0, queries: 0 },
      ...usage
    }
    tracker.onEvent = () => {}
    tracker._emit = vi.fn()
    return tracker
  }

  describe('_estimateTotalCost', () => {
    it('returns 0 for zero usage', () => {
      const tracker = createCostTracker()
      expect(tracker._estimateTotalCost()).toBe(0)
    })

    it('calculates anthropic input token cost', () => {
      const tracker = createCostTracker({}, {
        anthropic: { calls: 1, inputTokens: 1000, outputTokens: 0 }
      })
      // 1000/1000 * 0.003 = 0.003
      expect(tracker._estimateTotalCost()).toBeCloseTo(0.003)
    })

    it('calculates anthropic output token cost', () => {
      const tracker = createCostTracker({}, {
        anthropic: { calls: 1, inputTokens: 0, outputTokens: 1000 }
      })
      // 1000/1000 * 0.015 = 0.015
      expect(tracker._estimateTotalCost()).toBeCloseTo(0.015)
    })

    it('calculates perplexity query cost', () => {
      const tracker = createCostTracker({}, {
        perplexity: { calls: 10, queries: 10 }
      })
      // 10 * 0.03 = 0.30
      expect(tracker._estimateTotalCost()).toBeCloseTo(0.3)
    })

    it('calculates combined cost correctly', () => {
      const tracker = createCostTracker({}, {
        anthropic: { calls: 5, inputTokens: 5000, outputTokens: 2000 },
        perplexity: { calls: 5, queries: 5 }
      })
      // anthropic: (5000/1000)*0.003 + (2000/1000)*0.015 = 0.015 + 0.030 = 0.045
      // perplexity: 5 * 0.03 = 0.15
      // total: 0.195
      expect(tracker._estimateTotalCost()).toBeCloseTo(0.195)
    })
  })

  describe('_checkCostLimit', () => {
    it('does not throw when maxCostUSD is null', () => {
      const tracker = createCostTracker({ maxCostUSD: null })
      expect(() => tracker._checkCostLimit()).not.toThrow()
    })

    it('does not throw when maxCostUSD is undefined', () => {
      const tracker = createCostTracker({ maxCostUSD: undefined })
      expect(() => tracker._checkCostLimit()).not.toThrow()
    })

    it('does not throw when cost is under limit', () => {
      const tracker = createCostTracker(
        { maxCostUSD: 10 },
        { anthropic: { calls: 1, inputTokens: 1000, outputTokens: 0 } }
      )
      expect(() => tracker._checkCostLimit()).not.toThrow()
    })

    it('throws COST_LIMIT_EXCEEDED when cost exceeds limit', () => {
      const tracker = createCostTracker(
        { maxCostUSD: 0.001 },
        { anthropic: { calls: 1, inputTokens: 10000, outputTokens: 10000 } }
      )
      expect(() => tracker._checkCostLimit()).toThrow('COST_LIMIT_EXCEEDED')
    })

    it('does not throw when cost equals limit exactly', () => {
      // Cost = 0.003 (1000 input tokens)
      const tracker = createCostTracker(
        { maxCostUSD: 0.003 },
        { anthropic: { calls: 1, inputTokens: 1000, outputTokens: 0 } }
      )
      // Uses strict > comparison, so equal should not throw
      expect(() => tracker._checkCostLimit()).not.toThrow()
    })
  })
})

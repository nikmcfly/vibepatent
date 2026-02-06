import { createRequire } from 'module'
const require = createRequire(import.meta.url)
const { isRetryable, getDelay, withRetry } = require('./retry')

describe('isRetryable', () => {
  it('returns true for ECONNRESET', () => {
    expect(isRetryable({ code: 'ECONNRESET' })).toBe(true)
  })

  it('returns true for ETIMEDOUT', () => {
    expect(isRetryable({ code: 'ETIMEDOUT' })).toBe(true)
  })

  it('returns true for ENOTFOUND', () => {
    expect(isRetryable({ code: 'ENOTFOUND' })).toBe(true)
  })

  it('returns true for 429 status', () => {
    expect(isRetryable({ status: 429 })).toBe(true)
  })

  it('returns true for 500 status', () => {
    expect(isRetryable({ status: 500 })).toBe(true)
  })

  it('returns true for 502 status', () => {
    expect(isRetryable({ status: 502 })).toBe(true)
  })

  it('returns true for 503 status', () => {
    expect(isRetryable({ status: 503 })).toBe(true)
  })

  it('returns true for 504 status', () => {
    expect(isRetryable({ status: 504 })).toBe(true)
  })

  it('returns false for 400 status', () => {
    expect(isRetryable({ status: 400 })).toBe(false)
  })

  it('returns false for 401 status', () => {
    expect(isRetryable({ status: 401 })).toBe(false)
  })

  it('returns false for 404 status', () => {
    expect(isRetryable({ status: 404 })).toBe(false)
  })

  it('returns true for message containing "rate"', () => {
    expect(isRetryable({ message: 'rate limit exceeded' })).toBe(true)
  })

  it('returns true for message containing "overloaded"', () => {
    expect(isRetryable({ message: 'server overloaded' })).toBe(true)
  })

  it('returns false for unrelated message', () => {
    expect(isRetryable({ message: 'invalid input' })).toBe(false)
  })

  it('returns false for empty error object', () => {
    expect(isRetryable({})).toBe(false)
  })
})

describe('getDelay', () => {
  it('returns a value within expected range for attempt 0', () => {
    const delay = getDelay(0, 1000, 30000)
    // exponential = 1000 * 2^0 = 1000, jitter = [0, 1000)
    expect(delay).toBeGreaterThanOrEqual(1000)
    expect(delay).toBeLessThan(2000)
  })

  it('returns a value within expected range for attempt 2', () => {
    const delay = getDelay(2, 1000, 30000)
    // exponential = 1000 * 2^2 = 4000, jitter = [0, 1000)
    expect(delay).toBeGreaterThanOrEqual(4000)
    expect(delay).toBeLessThan(5000)
  })

  it('caps delay at maxDelayMs', () => {
    const delay = getDelay(10, 1000, 5000)
    // exponential = 1000 * 2^10 = 1024000, way over max
    expect(delay).toBeLessThanOrEqual(5000)
  })

  it('increases with higher attempt numbers on average', () => {
    // Run multiple samples to account for jitter
    const samples0 = Array.from({ length: 20 }, () => getDelay(0, 1000, 30000))
    const samples3 = Array.from({ length: 20 }, () => getDelay(3, 1000, 30000))
    const avg0 = samples0.reduce((a, b) => a + b, 0) / samples0.length
    const avg3 = samples3.reduce((a, b) => a + b, 0) / samples3.length
    expect(avg3).toBeGreaterThan(avg0)
  })
})

describe('withRetry', () => {
  it('returns result on first success', async () => {
    const fn = vi.fn().mockResolvedValue('ok')
    const result = await withRetry(fn, { maxRetries: 3, baseDelayMs: 1 })
    expect(result).toBe('ok')
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it('retries on retryable error and succeeds', async () => {
    const fn = vi.fn()
      .mockRejectedValueOnce({ code: 'ECONNRESET', message: 'connection reset' })
      .mockResolvedValue('ok')

    const result = await withRetry(fn, { maxRetries: 3, baseDelayMs: 1 })
    expect(result).toBe('ok')
    expect(fn).toHaveBeenCalledTimes(2)
  })

  it('throws immediately on non-retryable error', async () => {
    const err = { status: 400, message: 'bad request' }
    const fn = vi.fn().mockRejectedValue(err)

    await expect(withRetry(fn, { maxRetries: 3, baseDelayMs: 1 })).rejects.toEqual(err)
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it('exhausts maxRetries then throws', async () => {
    const err = { code: 'ECONNRESET', message: 'connection reset' }
    const fn = vi.fn().mockRejectedValue(err)

    await expect(withRetry(fn, { maxRetries: 2, baseDelayMs: 1 })).rejects.toEqual(err)
    expect(fn).toHaveBeenCalledTimes(3) // initial + 2 retries
  })

  it('respects custom maxRetries', async () => {
    const err = { code: 'ETIMEDOUT', message: 'timeout' }
    const fn = vi.fn().mockRejectedValue(err)

    await expect(withRetry(fn, { maxRetries: 1, baseDelayMs: 1 })).rejects.toEqual(err)
    expect(fn).toHaveBeenCalledTimes(2) // initial + 1 retry
  })

  it('succeeds on last retry attempt', async () => {
    const err = { status: 503, message: 'unavailable' }
    const fn = vi.fn()
      .mockRejectedValueOnce(err)
      .mockRejectedValueOnce(err)
      .mockResolvedValue('recovered')

    const result = await withRetry(fn, { maxRetries: 2, baseDelayMs: 1 })
    expect(result).toBe('recovered')
    expect(fn).toHaveBeenCalledTimes(3)
  })
})

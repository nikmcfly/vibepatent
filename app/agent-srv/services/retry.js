/**
 * Retry utility with exponential backoff for API calls.
 *
 * Retries on transient errors: network failures, rate limits (429), server errors (5xx).
 * Does not retry on client errors (4xx except 429) — those indicate bad input.
 */

const RETRYABLE_STATUS_CODES = new Set([429, 500, 502, 503, 504])

const DEFAULT_OPTIONS = {
  maxRetries: 3,
  baseDelayMs: 1000,
  maxDelayMs: 30000
}

function isRetryable(error) {
  // Network errors
  if (error.code === 'ECONNRESET' || error.code === 'ETIMEDOUT' || error.code === 'ENOTFOUND') {
    return true
  }
  // Anthropic SDK errors with status
  if (error.status && RETRYABLE_STATUS_CODES.has(error.status)) {
    return true
  }
  // Rate limit messages
  if (error.message && (error.message.includes('rate') || error.message.includes('overloaded'))) {
    return true
  }
  return false
}

function getDelay(attempt, baseDelayMs, maxDelayMs) {
  // Exponential backoff with jitter
  const exponential = baseDelayMs * Math.pow(2, attempt)
  const jitter = Math.random() * baseDelayMs
  return Math.min(exponential + jitter, maxDelayMs)
}

async function withRetry(fn, options = {}) {
  const { maxRetries, baseDelayMs, maxDelayMs } = { ...DEFAULT_OPTIONS, ...options }
  const label = options.label || 'API call'

  let lastError
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn()
    } catch (error) {
      lastError = error
      if (attempt < maxRetries && isRetryable(error)) {
        const delay = getDelay(attempt, baseDelayMs, maxDelayMs)
        console.log(`[Retry] ${label} failed (attempt ${attempt + 1}/${maxRetries + 1}): ${error.message}. Retrying in ${Math.round(delay)}ms...`)
        await new Promise(resolve => setTimeout(resolve, delay))
      } else {
        throw error
      }
    }
  }
  throw lastError
}

module.exports = { withRetry, isRetryable, getDelay }

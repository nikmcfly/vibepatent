import { describe, it, expect } from 'vitest'
import { getTimeAgo, generateProjectName, getSignalColor, getStatusLabel } from './index'

describe('getTimeAgo', () => {
  it('returns "Just now" for less than 1 minute ago', () => {
    const now = new Date()
    expect(getTimeAgo(now.toISOString())).toBe('Just now')
  })

  it('returns minutes ago for 5 minutes', () => {
    const date = new Date(Date.now() - 5 * 60 * 1000)
    expect(getTimeAgo(date.toISOString())).toBe('5m ago')
  })

  it('returns hours ago for 3 hours', () => {
    const date = new Date(Date.now() - 3 * 3600 * 1000)
    expect(getTimeAgo(date.toISOString())).toBe('3h ago')
  })

  it('returns days ago for 2 days', () => {
    const date = new Date(Date.now() - 2 * 86400 * 1000)
    expect(getTimeAgo(date.toISOString())).toBe('2d ago')
  })

  it('returns locale date for more than 7 days', () => {
    const date = new Date(Date.now() - 10 * 86400 * 1000)
    const result = getTimeAgo(date.toISOString())
    // Should be a locale date string, not "Xd ago"
    expect(result).not.toContain('d ago')
    expect(result).not.toBe('Just now')
  })
})

describe('generateProjectName', () => {
  it('returns first 5 words for short thesis', () => {
    const name = generateProjectName('Smart toaster control')
    expect(name).toBe('Smart toaster control')
  })

  it('takes only first 5 words for long thesis', () => {
    const name = generateProjectName('A novel method for detecting anomalies in network traffic using deep learning')
    // After stripping "A", takes first 5 words of remaining
    expect(name.split(/\s+/).length).toBeLessThanOrEqual(5)
  })

  it('truncates names longer than 30 chars', () => {
    const name = generateProjectName('Electrochemical biosensor platform with integrated microfluidics')
    expect(name.length).toBeLessThanOrEqual(30)
  })

  it('strips leading article "the"', () => {
    const name = generateProjectName('The best invention ever made')
    expect(name).not.toMatch(/^[Tt]he\s/)
  })

  it('strips leading article "a"', () => {
    const name = generateProjectName('A smart toaster device')
    expect(name).not.toMatch(/^[Aa]\s/)
  })

  it('strips leading article "an"', () => {
    const name = generateProjectName('An improved algorithm for sorting')
    expect(name).not.toMatch(/^[Aa]n\s/)
  })
})

describe('getSignalColor', () => {
  it('returns success for GREEN_LIGHT', () => {
    expect(getSignalColor('GREEN_LIGHT')).toBe('var(--success)')
  })

  it('returns success for PASSED', () => {
    expect(getSignalColor('PASSED')).toBe('var(--success)')
  })

  it('returns warning for YELLOW_LIGHT', () => {
    expect(getSignalColor('YELLOW_LIGHT')).toBe('var(--warning)')
  })

  it('returns warning for FLAGGED', () => {
    expect(getSignalColor('FLAGGED')).toBe('var(--warning)')
  })

  it('returns error for RED_LIGHT', () => {
    expect(getSignalColor('RED_LIGHT')).toBe('var(--error)')
  })

  it('returns error for REJECTED', () => {
    expect(getSignalColor('REJECTED')).toBe('var(--error)')
  })

  it('returns text-secondary for undefined', () => {
    expect(getSignalColor(undefined)).toBe('var(--text-secondary)')
  })

  it('returns text-secondary for unknown signal', () => {
    expect(getSignalColor('UNKNOWN')).toBe('var(--text-secondary)')
  })
})

describe('getStatusLabel', () => {
  it('returns label for THESIS_INTAKE phase', () => {
    const result = getStatusLabel(undefined, 'THESIS_INTAKE')
    expect(result.label).toBe('Analyzing...')
  })

  it('returns label for COMPLETED status', () => {
    const result = getStatusLabel('COMPLETED')
    expect(result.label).toBe('Complete')
    expect(result.color).toBe('var(--success)')
  })

  it('returns label for lowercase completed status', () => {
    const result = getStatusLabel('completed')
    expect(result.label).toBe('Complete')
  })

  it('currentPhase takes priority over status', () => {
    const result = getStatusLabel('completed', 'VALIDATION_LOOP')
    expect(result.label).toBe('Validating...')
  })

  it('returns default Draft for unknown values', () => {
    const result = getStatusLabel(undefined, undefined)
    expect(result.label).toBe('Draft')
    expect(result.dotClass).toBe('paused')
  })
})

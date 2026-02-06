import { createRequire } from 'module'
const require = createRequire(import.meta.url)
const { Investigator } = require('./investigator')

describe('Investigator.analyzeResults', () => {
  let investigator

  beforeEach(() => {
    investigator = new Investigator()
  })

  it('returns risk 1 for empty results', () => {
    const analysis = investigator.analyzeResults({ web: [], academic: [], patents: [] })
    expect(analysis.overallRisk).toBe(1)
    expect(analysis.highRisk).toHaveLength(0)
    expect(analysis.mediumRisk).toHaveLength(0)
    expect(analysis.lowRisk).toHaveLength(0)
  })

  it('classifies patent results as highRisk', () => {
    const results = {
      web: [],
      academic: [],
      patents: [
        { query: 'test', type: 'patent', source: 'patents', results: [{ title: 'Patent A' }] }
      ]
    }
    const analysis = investigator.analyzeResults(results)
    expect(analysis.highRisk).toHaveLength(1)
    expect(analysis.highRisk[0].source).toBe('patents')
  })

  it('classifies academic results as mediumRisk', () => {
    const results = {
      web: [],
      academic: [
        { query: 'test', type: 'academic', source: 'academic', results: [{ title: 'Paper A' }] }
      ],
      patents: []
    }
    const analysis = investigator.analyzeResults(results)
    expect(analysis.mediumRisk).toHaveLength(1)
    expect(analysis.mediumRisk[0].source).toBe('academic')
  })

  it('classifies web results as lowRisk', () => {
    const results = {
      web: [
        { query: 'test', type: 'web', source: 'web', results: [{ title: 'Blog A' }] }
      ],
      academic: [],
      patents: []
    }
    const analysis = investigator.analyzeResults(results)
    expect(analysis.lowRisk).toHaveLength(1)
    expect(analysis.lowRisk[0].source).toBe('web')
  })

  it('puts empty results into whiteSpace', () => {
    const results = {
      web: [
        { query: 'novel idea', type: 'web', source: 'web', results: [] }
      ],
      academic: [],
      patents: []
    }
    const analysis = investigator.analyzeResults(results)
    expect(analysis.whiteSpace).toHaveLength(1)
    expect(analysis.whiteSpace[0].query).toBe('novel idea')
  })

  it('skips errored result sets', () => {
    const results = {
      web: [
        { query: 'test', type: 'web', source: 'web', error: 'timeout', results: [] }
      ],
      academic: [],
      patents: []
    }
    const analysis = investigator.analyzeResults(results)
    // Error results are skipped entirely — not counted as any risk
    expect(analysis.lowRisk).toHaveLength(0)
    expect(analysis.whiteSpace).toHaveLength(0)
  })

  it('caps overallRisk at 10', () => {
    const patents = Array.from({ length: 20 }, (_, i) => ({
      query: `query ${i}`,
      type: 'patent',
      source: 'patents',
      results: [{ title: `Patent ${i}` }]
    }))
    const results = { web: [], academic: [], patents }
    const analysis = investigator.analyzeResults(results)
    expect(analysis.overallRisk).toBeLessThanOrEqual(10)
  })

  it('calculates risk correctly for mixed results', () => {
    const results = {
      web: [
        { query: 'w1', source: 'web', results: [{ title: 'W1' }] }
      ],
      academic: [
        { query: 'a1', source: 'academic', results: [{ title: 'A1' }] }
      ],
      patents: [
        { query: 'p1', source: 'patents', results: [{ title: 'P1' }] }
      ]
    }
    const analysis = investigator.analyzeResults(results)
    // patent*3 + academic*2 + web*1 = 3+2+1 = 6, /3 = 2
    expect(analysis.overallRisk).toBe(2)
  })

  it('whiteSpace reduces overallRisk', () => {
    const results = {
      web: [
        { query: 'found', source: 'web', results: [{ title: 'W1' }] },
        { query: 'nothing', source: 'web', results: [] }
      ],
      academic: [],
      patents: []
    }
    const analysis = investigator.analyzeResults(results)
    // web*1 + whiteSpace*(-1) = 1-1 = 0, /3 = 0, max(1, 0) = 1
    expect(analysis.overallRisk).toBe(1)
  })
})

describe('Investigator._generateExpandedQueries', () => {
  let investigator

  beforeEach(() => {
    investigator = new Investigator()
  })

  it('generates 4 expanded queries from string input', () => {
    const queries = investigator._generateExpandedQueries('machine learning toaster control', 'close match')
    expect(queries).toHaveLength(4)
  })

  it('generates queries from object input with query_text', () => {
    const queries = investigator._generateExpandedQueries(
      { query_text: 'blockchain patent system' },
      'similar concept found'
    )
    expect(queries).toHaveLength(4)
    expect(queries[0].query_text).toContain('blockchain patent system')
  })

  it('assigns correct query types', () => {
    const queries = investigator._generateExpandedQueries('neural network optimizer', 'reason')
    const types = queries.map(q => q.type)
    expect(types).toContain('synonym_expansion')
    expect(types).toContain('temporal_search')
    expect(types).toContain('academic_deep')
  })

  it('each query has query_text, type, and rationale', () => {
    const queries = investigator._generateExpandedQueries('test query input', 'reason')
    for (const q of queries) {
      expect(q).toHaveProperty('query_text')
      expect(q).toHaveProperty('type')
      expect(q).toHaveProperty('rationale')
      expect(typeof q.query_text).toBe('string')
    }
  })

  it('synonym expansion appends "alternative implementation"', () => {
    const queries = investigator._generateExpandedQueries('smart toaster', 'reason')
    const synonym = queries.find(q => q.type === 'synonym_expansion')
    expect(synonym.query_text).toContain('alternative implementation')
  })

  it('temporal search appends "before:2020"', () => {
    const queries = investigator._generateExpandedQueries('smart toaster', 'reason')
    const temporal = queries.find(q => q.type === 'temporal_search')
    expect(temporal.query_text).toContain('before:2020')
  })
})

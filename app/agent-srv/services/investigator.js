/**
 * Investigator Agent - Prior Art Search Specialist
 *
 * Executes "Triple-Tap" search across three domains:
 * 1. Web (GitHub, StackOverflow, tech blogs)
 * 2. Academic (ArXiv, Google Scholar, IEEE)
 * 3. Patents (USPTO, Google Patents)
 *
 * Uses Perplexity API for web/academic and USPTO API for patents.
 */

const https = require('https')
const { withRetry } = require('./retry')

class Investigator {
  constructor(config = {}) {
    this.perplexityKey = config.perplexityKey || process.env.PERPLEXITY_API_KEY
    this.searchResults = {
      web: [],
      academic: [],
      patents: []
    }
  }

  /**
   * Configure API keys
   */
  configure(config) {
    if (config.perplexityKey) this.perplexityKey = config.perplexityKey
  }

  /**
   * Execute Triple-Tap search
   */
  async tripleTapSearch(killQueries) {
    console.log('[Investigator] Starting Triple-Tap search...')

    const results = {
      web: [],
      academic: [],
      patents: [],
      summary: {
        totalResults: 0,
        sourceCounts: { web: 0, academic: 0, patents: 0 }
      }
    }

    // Execute searches in parallel
    const [webResults, academicResults, patentResults] = await Promise.all([
      this.searchWeb(killQueries.web_queries || []),
      this.searchAcademic(killQueries.academic_queries || []),
      this.searchPatents(killQueries.patent_queries || [])
    ])

    results.web = webResults
    results.academic = academicResults
    results.patents = patentResults

    results.summary.sourceCounts = {
      web: webResults.length,
      academic: academicResults.length,
      patents: patentResults.length
    }
    results.summary.totalResults = webResults.length + academicResults.length + patentResults.length

    console.log('[Investigator] Search complete:', results.summary)
    return results
  }

  /**
   * Search web sources using Perplexity API
   */
  async searchWeb(queries) {
    if (!this.perplexityKey) {
      console.log('[Investigator] No Perplexity key - using mock web search')
      return this._mockWebSearch(queries)
    }

    const results = []

    for (const query of queries) {
      try {
        const response = await this._perplexitySearch(query.query_text, 'web')
        results.push({
          query: query.query_text,
          type: query.type,
          source: 'web',
          results: response.results || [],
          citations: response.citations || []
        })
      } catch (error) {
        console.error('[Investigator] Web search error:', error.message)
        results.push({
          query: query.query_text,
          type: query.type,
          source: 'web',
          error: error.message,
          results: []
        })
      }
    }

    return results
  }

  /**
   * Search academic sources using Perplexity API
   */
  async searchAcademic(queries) {
    if (!this.perplexityKey) {
      console.log('[Investigator] No Perplexity key - using mock academic search')
      return this._mockAcademicSearch(queries)
    }

    const results = []

    for (const query of queries) {
      try {
        // Add academic-focused terms
        const academicQuery = `${query.query_text} site:arxiv.org OR site:ieee.org OR site:scholar.google.com`
        const response = await this._perplexitySearch(academicQuery, 'academic')
        results.push({
          query: query.query_text,
          type: query.type,
          source: 'academic',
          results: response.results || [],
          citations: response.citations || []
        })
      } catch (error) {
        console.error('[Investigator] Academic search error:', error.message)
        results.push({
          query: query.query_text,
          type: query.type,
          source: 'academic',
          error: error.message,
          results: []
        })
      }
    }

    return results
  }

  /**
   * Search USPTO patent database
   */
  async searchPatents(queries) {
    const results = []

    for (const query of queries) {
      try {
        const response = await this._usptoSearch(query.query_text)
        results.push({
          query: query.query_text,
          type: query.type,
          source: 'patents',
          results: response.patents || [],
          totalHits: response.totalHits || 0
        })
      } catch (error) {
        console.error('[Investigator] Patent search error:', error.message)
        results.push({
          query: query.query_text,
          type: query.type,
          source: 'patents',
          error: error.message,
          results: []
        })
      }
    }

    return results
  }

  /**
   * Call Perplexity API
   */
  async _perplexitySearch(query, domain) {
    return withRetry(() => this._perplexityRequest(query, domain), { label: `Investigator.perplexity(${domain})` })
  }

  async _perplexityRequest(query, domain) {
    return new Promise((resolve, reject) => {
      const data = JSON.stringify({
        model: 'sonar',
        messages: [
          {
            role: 'system',
            content: `You are a prior art research assistant. Search for existing technologies, papers, and implementations related to the query. Focus on ${domain} sources. Return specific citations with URLs.`
          },
          {
            role: 'user',
            content: `Find prior art for: ${query}`
          }
        ],
        max_tokens: 1024,
        return_citations: true
      })

      const options = {
        hostname: 'api.perplexity.ai',
        port: 443,
        path: '/chat/completions',
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.perplexityKey}`,
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(data)
        }
      }

      const req = https.request(options, (res) => {
        let body = ''
        res.on('data', chunk => body += chunk)
        res.on('end', () => {
          try {
            const json = JSON.parse(body)
            if (json.error) {
              reject(new Error(json.error.message || 'Perplexity API error'))
            } else {
              resolve({
                results: [{ content: json.choices?.[0]?.message?.content }],
                citations: json.citations || []
              })
            }
          } catch (e) {
            reject(e)
          }
        })
      })

      req.setTimeout(30000, () => {
        req.destroy()
        reject(new Error('Perplexity API request timed out'))
      })
      req.on('error', reject)
      req.write(data)
      req.end()
    })
  }

  /**
   * Search USPTO PatentsView API
   */
  async _usptoSearch(query) {
    return new Promise((resolve, reject) => {
      // Clean query for USPTO API
      const cleanQuery = query.replace(/[^\w\s]/g, ' ').trim()

      const searchParams = JSON.stringify({
        q: { _text_any: { patent_abstract: cleanQuery } },
        f: ['patent_number', 'patent_title', 'patent_abstract', 'patent_date'],
        o: { per_page: 10 }
      })

      const options = {
        hostname: 'api.patentsview.org',
        port: 443,
        path: '/patents/query',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(searchParams)
        }
      }

      const req = https.request(options, (res) => {
        let body = ''
        res.on('data', chunk => body += chunk)
        res.on('end', () => {
          try {
            const json = JSON.parse(body)
            const patents = (json.patents || []).map(p => ({
              number: p.patent_number,
              title: p.patent_title,
              abstract: p.patent_abstract,
              date: p.patent_date,
              url: `https://patents.google.com/patent/US${p.patent_number}`
            }))
            resolve({
              patents,
              totalHits: json.total_patent_count || 0
            })
          } catch (e) {
            reject(e)
          }
        })
      })

      req.setTimeout(30000, () => {
        req.destroy()
        reject(new Error('USPTO API request timed out'))
      })
      req.on('error', reject)
      req.write(searchParams)
      req.end()
    })
  }

  /**
   * Mock web search for testing
   */
  _mockWebSearch(queries) {
    return queries.map(q => ({
      query: q.query_text,
      type: q.type,
      source: 'web',
      mock: true,
      results: [
        {
          title: `[Mock] Related implementation for: ${q.query_text.substring(0, 30)}...`,
          url: 'https://github.com/example/repo',
          snippet: 'This is a mock search result. Configure PERPLEXITY_API_KEY for real results.'
        }
      ]
    }))
  }

  /**
   * Mock academic search for testing
   */
  _mockAcademicSearch(queries) {
    return queries.map(q => ({
      query: q.query_text,
      type: q.type,
      source: 'academic',
      mock: true,
      results: [
        {
          title: `[Mock] Academic paper related to: ${q.query_text.substring(0, 30)}...`,
          url: 'https://arxiv.org/abs/0000.00000',
          snippet: 'This is a mock academic result. Configure PERPLEXITY_API_KEY for real results.'
        }
      ]
    }))
  }

  /**
   * Analyze search results for threats
   */
  analyzeResults(searchResults) {
    const analysis = {
      highRisk: [],
      mediumRisk: [],
      lowRisk: [],
      whiteSpace: [],
      overallRisk: 0
    }

    // Combine all results
    const allResults = [
      ...searchResults.web,
      ...searchResults.academic,
      ...searchResults.patents
    ]

    for (const resultSet of allResults) {
      if (resultSet.error) continue

      const hasResults = resultSet.results && resultSet.results.length > 0

      if (!hasResults) {
        // No results = potential white space
        analysis.whiteSpace.push({
          query: resultSet.query,
          type: resultSet.type,
          source: resultSet.source
        })
      } else if (resultSet.source === 'patents') {
        // Patent results are high risk
        analysis.highRisk.push({
          query: resultSet.query,
          source: resultSet.source,
          count: resultSet.results.length,
          topResult: resultSet.results[0]
        })
      } else if (resultSet.source === 'academic') {
        // Academic results are medium risk
        analysis.mediumRisk.push({
          query: resultSet.query,
          source: resultSet.source,
          count: resultSet.results.length
        })
      } else {
        // Web results are lower risk
        analysis.lowRisk.push({
          query: resultSet.query,
          source: resultSet.source,
          count: resultSet.results.length
        })
      }
    }

    // Calculate overall risk (1-10)
    const patentWeight = analysis.highRisk.length * 3
    const academicWeight = analysis.mediumRisk.length * 2
    const webWeight = analysis.lowRisk.length * 1
    const whiteSpaceBonus = analysis.whiteSpace.length * -1

    analysis.overallRisk = Math.min(10, Math.max(1,
      Math.round((patentWeight + academicWeight + webWeight + whiteSpaceBonus) / 3)
    ))

    return analysis
  }

  /**
   * "Не верю" (Don't Believe) - Deeper search for YELLOW_LIGHT situations
   * When examiner says "close but not fatal", we dig deeper to either:
   * 1. Find the killing blow (upgrade to RED_LIGHT)
   * 2. Confirm it's truly white space (confirm GREEN_LIGHT)
   *
   * This implements the "не верю" principle from the original protocol.
   */
  async deeperSearch(originalQuery, yellowLightReason, options = {}) {
    console.log('[Investigator] "Не верю" deeper search triggered')

    // Generate expanded queries based on the yellow light feedback
    const expandedQueries = this._generateExpandedQueries(originalQuery, yellowLightReason)

    const results = {
      original: originalQuery,
      yellowLightReason,
      expandedSearches: [],
      verdict: null, // Will be 'CONFIRM_GREEN' or 'UPGRADE_RED'
      confidence: 0
    }

    // Search with expanded queries
    for (const expanded of expandedQueries) {
      const searchResult = await this._deepSearch(expanded)
      results.expandedSearches.push({
        query: expanded,
        results: searchResult
      })
    }

    // Analyze if deeper search found anything more threatening
    const threatFound = results.expandedSearches.some(s =>
      s.results && s.results.length > 0 && !s.results[0]?.mock
    )

    if (threatFound) {
      results.verdict = 'UPGRADE_RED'
      results.confidence = 0.8
      console.log('[Investigator] Deeper search found threat - upgrading to RED_LIGHT')
    } else {
      results.verdict = 'CONFIRM_GREEN'
      results.confidence = 0.7
      console.log('[Investigator] Deeper search confirmed white space - GREEN_LIGHT')
    }

    return results
  }

  /**
   * Generate expanded queries for deeper search
   */
  _generateExpandedQueries(originalQuery, reason) {
    const queries = []
    const baseQuery = typeof originalQuery === 'string' ? originalQuery : originalQuery.query_text

    // 1. Synonym expansion
    queries.push({
      query_text: `${baseQuery} alternative implementation`,
      type: 'synonym_expansion',
      rationale: 'Search for alternative terminology'
    })

    // 2. Component breakdown
    const words = baseQuery.split(' ').filter(w => w.length > 4)
    if (words.length >= 2) {
      queries.push({
        query_text: `"${words[0]}" AND "${words[1]}" patent prior art`,
        type: 'component_search',
        rationale: 'Search for component combinations'
      })
    }

    // 3. Temporal search (older implementations)
    queries.push({
      query_text: `${baseQuery} before:2020`,
      type: 'temporal_search',
      rationale: 'Search for older prior art'
    })

    // 4. Academic deep dive
    queries.push({
      query_text: `${baseQuery} research paper arxiv IEEE`,
      type: 'academic_deep',
      rationale: 'Deep academic search'
    })

    return queries
  }

  /**
   * Execute deep search query
   */
  async _deepSearch(query) {
    if (!this.perplexityKey) {
      return [{
        title: '[Mock] Deep search result',
        mock: true,
        snippet: 'Configure PERPLEXITY_API_KEY for real deep search'
      }]
    }

    try {
      const response = await this._perplexitySearch(query.query_text, 'deep')
      return response.results || []
    } catch (error) {
      console.error('[Investigator] Deep search error:', error.message)
      return []
    }
  }

  /**
   * Batch deeper search for multiple YELLOW_LIGHT claims
   */
  async batchDeeperSearch(yellowLightClaims) {
    console.log(`[Investigator] Batch deeper search for ${yellowLightClaims.length} claims`)

    const results = []
    for (const claim of yellowLightClaims) {
      const deepResult = await this.deeperSearch(
        claim.query || claim.element,
        claim.rationale || claim.reason
      )
      results.push({
        claimNumber: claim.claimNumber,
        ...deepResult
      })
    }

    return {
      results,
      summary: {
        total: results.length,
        upgradedToRed: results.filter(r => r.verdict === 'UPGRADE_RED').length,
        confirmedGreen: results.filter(r => r.verdict === 'CONFIRM_GREEN').length
      }
    }
  }
}

module.exports = { Investigator }

/**
 * Gemini Service
 *
 * Uses Google's Gemini 3 Pro for large-context threat analysis.
 * Gemini 3 Pro has 1M+ token context window - ideal for analyzing large prior art corpus.
 */

const { withRetry } = require('./retry')

class GeminiService {
  constructor(apiKey = null) {
    this.apiKey = apiKey
    this.model = 'gemini-3-pro-preview' // Gemini 3 Pro with 1M context
    this.baseUrl = 'https://generativelanguage.googleapis.com/v1beta'
  }

  configure(apiKey) {
    this.apiKey = apiKey
  }

  isConfigured() {
    return !!this.apiKey
  }

  /**
   * Analyze threat matrix from prior art corpus
   * This is the main use case - Gemini can process the entire corpus in one call
   */
  async analyzeThreatMatrix(thesis, searchResults) {
    if (!this.apiKey) {
      return { success: false, error: 'Gemini API key not configured' }
    }

    try {
      // Build corpus text from search results
      const corpusText = this._buildCorpusText(searchResults)

      const prompt = `You are an expert patent examiner analyzing prior art for a patent application.

## Invention Thesis
${thesis}

## Prior Art Corpus
${corpusText}

## Task
Analyze the prior art corpus and produce a comprehensive threat matrix for this invention.

Respond ONLY with valid JSON in this exact format:
{
  "overallThreatLevel": <number 1-10>,
  "summary": "<brief summary of patent landscape>",
  "conflicts": [
    {
      "conflictType": "anticipation_102" | "obviousness_103",
      "severity": <number 1-10>,
      "description": "<what the conflict is>",
      "conflictingReferences": [
        {
          "citation": "<reference title/patent number>",
          "quotedText": "<relevant quote from the reference>"
        }
      ]
    }
  ],
  "whiteSpaceAreas": [
    {
      "area": "<area where invention appears novel>",
      "opportunity": "<why this is patentable>"
    }
  ],
  "recommendations": [
    "<specific recommendation for strengthening claims>"
  ]
}`

      const response = await this._callGemini(prompt)

      if (!response.success) {
        return response
      }

      // Parse JSON from response
      const jsonMatch = response.text.match(/\{[\s\S]*\}/)
      if (!jsonMatch) {
        return { success: false, error: 'Failed to parse Gemini response as JSON' }
      }

      const threatMatrix = JSON.parse(jsonMatch[0])
      return { success: true, data: threatMatrix }
    } catch (error) {
      console.error('[Gemini] Error analyzing threat matrix:', error.message)
      return { success: false, error: error.message }
    }
  }

  /**
   * Build corpus text from search results for analysis
   */
  _buildCorpusText(searchResults) {
    const sections = []

    // Patents
    if (searchResults.patents?.length > 0) {
      sections.push('### Patent Prior Art')
      for (const query of searchResults.patents) {
        if (query.results?.length > 0) {
          for (const result of query.results) {
            sections.push(`- **${result.title || result.patent_number || 'Patent'}**`)
            if (result.abstract) sections.push(`  Abstract: ${result.abstract}`)
            if (result.snippet) sections.push(`  ${result.snippet}`)
            if (result.claims) sections.push(`  Claims: ${result.claims.slice(0, 500)}...`)
          }
        }
      }
    }

    // Academic papers
    if (searchResults.academic?.length > 0) {
      sections.push('\n### Academic Prior Art')
      for (const query of searchResults.academic) {
        if (query.results?.length > 0) {
          for (const result of query.results) {
            sections.push(`- **${result.title || 'Paper'}**`)
            if (result.snippet) sections.push(`  ${result.snippet}`)
            if (result.url) sections.push(`  URL: ${result.url}`)
          }
        }
      }
    }

    // Web results
    if (searchResults.web?.length > 0) {
      sections.push('\n### Web Prior Art')
      for (const query of searchResults.web) {
        if (query.results?.length > 0) {
          for (const result of query.results) {
            sections.push(`- **${result.title || 'Web Result'}**`)
            if (result.snippet) sections.push(`  ${result.snippet}`)
            if (result.url) sections.push(`  URL: ${result.url}`)
          }
        }
      }
    }

    return sections.join('\n') || 'No prior art found.'
  }

  /**
   * Call Gemini API
   */
  async _callGemini(prompt, options = {}) {
    const url = `${this.baseUrl}/models/${this.model}:generateContent`

    const body = {
      contents: [{
        parts: [{
          text: prompt
        }]
      }],
      generationConfig: {
        temperature: options.temperature || 0.3,
        maxOutputTokens: options.maxTokens || 8192,
        topP: 0.95,
        topK: 40
      }
    }

    try {
      const response = await withRetry(async () => {
        const res = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': this.apiKey
          },
          body: JSON.stringify(body)
        })

        if (!res.ok) {
          const errorText = await res.text()
          const err = new Error(`Gemini API error: ${res.status}`)
          err.status = res.status
          console.error('[Gemini] API Error:', res.status, errorText)
          throw err
        }

        return res
      }, { label: 'Gemini.generate' })

      const data = await response.json()

      if (data.candidates?.[0]?.content?.parts?.[0]?.text) {
        return { success: true, text: data.candidates[0].content.parts[0].text }
      }

      return { success: false, error: 'No response from Gemini' }
    } catch (error) {
      console.error('[Gemini] Request failed:', error.message)
      return { success: false, error: error.message }
    }
  }
}

module.exports = { GeminiService }

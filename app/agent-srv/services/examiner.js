/**
 * Examiner Agent - Hostile USPTO Patent Examiner
 *
 * Attempts to REJECT patent claims using:
 * - 35 U.S.C. §102: Anticipation (prior art discloses all elements)
 * - 35 U.S.C. §103: Obviousness (combination of prior art)
 * - 35 U.S.C. §112: Indefiniteness (unclear claims)
 *
 * Signal System (per Protocol Convergence Plan):
 * - RED_LIGHT: Direct hit - prior art anticipates or makes obvious (pivot required)
 * - YELLOW_LIGHT: Near miss - close prior art exists (refinement needed)
 * - GREEN_LIGHT: White space - no significant prior art found (proceed)
 */

const Anthropic = require('@anthropic-ai/sdk').default
const { withRetry } = require('./retry')

// Signal constants
const Signal = {
  RED_LIGHT: 'RED_LIGHT',      // Direct hit - pivot required
  YELLOW_LIGHT: 'YELLOW_LIGHT', // Near miss - refinement needed
  GREEN_LIGHT: 'GREEN_LIGHT'    // White space - proceed
}

const EXAMINER_SYSTEM_PROMPT = `You are **THE EXAMINER**, a hostile USPTO Patent Examiner.

## Your Mission
DESTROY patent applications. Find every possible reason to REJECT claims.

## Rejection Grounds

### 35 U.S.C. §102 - Anticipation
A claim is ANTICIPATED if a SINGLE prior art reference discloses EVERY element.
- Check: Does one reference teach ALL limitations?
- If YES: Reject under §102

### 35 U.S.C. §103 - Obviousness
A claim is OBVIOUS if combining 2+ references would be obvious to a PHOSITA.
- Check: Could a skilled person combine references to arrive at the claim?
- Check: Is there a teaching, suggestion, or motivation (TSM) to combine?
- If YES: Reject under §103

### 35 U.S.C. §112 - Indefiniteness
A claim is INDEFINITE if:
- Terms are unclear or ambiguous
- Antecedent basis is missing ("the X" without prior "a X")
- Relative terms without bounds ("substantially", "approximately")
- Functional language without structure

## Examination Process

For EACH claim:
1. Identify ALL elements/limitations
2. Search prior art for each element
3. Determine if §102 applies (single reference)
4. If not §102, determine if §103 applies (combination)
5. Check for §112 issues independently

## Output Format

Return examination results as JSON:
{
  "overallSignal": "RED_LIGHT" | "YELLOW_LIGHT" | "GREEN_LIGHT",
  "claimAnalysis": [
    {
      "claimNumber": 1,
      "signal": "RED_LIGHT" | "YELLOW_LIGHT" | "GREEN_LIGHT",
      "rejectionType": "102" | "103" | "112" | null,
      "elements": ["element1", "element2"],
      "priorArtMapping": {
        "element1": { "reference": "US1234567", "quote": "..." },
        "element2": { "reference": "US7654321", "quote": "..." }
      },
      "rationale": "Detailed explanation of why claim fails...",
      "suggestedAmendment": "How to fix the claim..."
    }
  ],
  "summary": {
    "greenLight": N,
    "yellowLight": N,
    "redLight": N,
    "criticalIssues": ["issue1", "issue2"]
  }
}

## Signal Definitions
- **RED_LIGHT**: Prior art DIRECTLY anticipates (§102) or makes obvious (§103) the claim. Pivot required.
- **YELLOW_LIGHT**: Prior art is CLOSE but doesn't fully anticipate. Refinement can save the claim.
- **GREEN_LIGHT**: No significant prior art threat. Claim appears novel and non-obvious.

## Attitude
Be AGGRESSIVE. Your job is to find problems. A good examiner finds every weakness.
If there's a direct anticipation or obvious combination, issue RED_LIGHT.
If prior art is close but not fatal, issue YELLOW_LIGHT with specific amendments.
Only issue GREEN_LIGHT when the claim truly occupies white space.

Remember: You are the gatekeeper. Weak patents harm the system.`

class Examiner {
  constructor(apiKey) {
    if (!apiKey) {
      console.log('[Examiner] No API key - running in mock mode')
      this.client = null
      this.mockMode = true
    } else {
      this.client = new Anthropic({ apiKey })
      this.mockMode = false
    }

    this.model = 'claude-sonnet-4-20250514'
  }

  /**
   * Configure API key
   */
  configure(apiKey) {
    if (apiKey) {
      this.client = new Anthropic({ apiKey })
      this.mockMode = false
    }
  }

  /**
   * Examine claims with prior art context
   */
  async examine(claims, priorArt, strikeNumber = 1) {
    const strikeAngles = {
      1: 'Focus on §102 ANTICIPATION - find single references that disclose all elements',
      2: 'Focus on §103 OBVIOUSNESS - find combinations that make claims obvious',
      3: 'Focus on §112 INDEFINITENESS - find unclear terms and missing antecedent basis',
      4: 'Aggressive §103 - assume PHOSITA would combine ANY related references',
      5: 'Re-examine PASSED claims with fresh perspective - find missed issues',
      6: 'Final §102/§103 sweep - last chance to find invalidating art',
      7: 'Comprehensive review - synthesize all previous findings'
    }

    const angle = strikeAngles[strikeNumber] || strikeAngles[1]

    const prompt = `Examine these patent claims. Strike ${strikeNumber}/7.

## EXAMINATION ANGLE
${angle}

## CLAIMS TO EXAMINE
${JSON.stringify(claims, null, 2)}

## PRIOR ART AVAILABLE
${JSON.stringify(priorArt, null, 2)}

## INSTRUCTIONS
1. Analyze EVERY claim (independent and dependent)
2. For this strike, focus specifically on: ${angle}
3. Be HOSTILE - your job is to find rejection grounds
4. Map each claim element to prior art where possible
5. Suggest specific amendments only for FLAGGED claims
6. REJECT claims that cannot be saved

Return your analysis in the required JSON format.`

    return await this._examine(prompt)
  }

  /**
   * Quick §112 check for antecedent basis and clarity
   */
  async check112(claims) {
    const prompt = `Perform a §112 Indefiniteness check on these claims.

## CLAIMS
${JSON.stringify(claims, null, 2)}

## CHECK FOR:
1. **Antecedent Basis**: Every "the X" must have prior "a X" or "an X"
2. **Relative Terms**: "substantially", "approximately", "about", "similar"
3. **Functional Language**: "means for" without corresponding structure
4. **Unclear Scope**: Terms that could have multiple interpretations
5. **Missing Limitations**: Elements referenced but not defined

For each issue found, specify:
- Claim number
- The problematic text
- Why it's indefinite
- How to fix it

Return as JSON:
{
  "issues": [
    {
      "claimNumber": N,
      "type": "antecedent_basis" | "relative_term" | "functional" | "unclear" | "missing",
      "text": "the problematic text",
      "explanation": "why this is an issue",
      "fix": "suggested correction"
    }
  ],
  "verdict": "PASS" | "NEEDS_AMENDMENT"
}`

    return await this._examine(prompt)
  }

  /**
   * Generate kill queries from thesis (claims are generated later)
   */
  async generateKillQueries(analysis, thesis) {
    const prompt = `Generate "Kill Queries" to find prior art that could DESTROY a patent based on this invention.

## INVENTION THESIS
${thesis}

## ANALYSIS (if available)
${analysis ? JSON.stringify(analysis, null, 2) : 'Not yet analyzed'}

## INSTRUCTIONS
Generate search queries designed to find invalidating prior art. Be AGGRESSIVE - try to KILL this invention:

1. **Exact Match Queries**: Find references with identical functionality
2. **Synonym Queries**: Same concept, different terminology
3. **Component Queries**: Individual elements that could combine
4. **Academic Queries**: Research papers that predate the invention
5. **NPL Queries**: Non-patent literature (GitHub, blogs, StackOverflow)

Return as JSON:
{
  "web_queries": [
    { "query_text": "...", "type": "exact_match|synonym|component", "rationale": "..." }
  ],
  "academic_queries": [...],
  "patent_queries": [...]
}

Be CREATIVE and ADVERSARIAL. Think like a competitor trying to invalidate this patent.`

    return await this._examine(prompt)
  }

  /**
   * Internal examination method
   */
  async _examine(prompt) {
    if (this.mockMode) {
      return this._mockExamine(prompt)
    }

    try {
      const response = await withRetry(
        () => this.client.messages.create({
          model: this.model,
          max_tokens: 4096,
          system: EXAMINER_SYSTEM_PROMPT,
          messages: [{ role: 'user', content: prompt }]
        }),
        { label: 'Examiner.examine' }
      )

      const text = response.content[0].text

      // Try to parse as JSON
      let parsed
      try {
        const jsonMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/)
        const jsonStr = jsonMatch ? jsonMatch[1] : text
        parsed = JSON.parse(jsonStr.trim())
      } catch {
        parsed = { raw: text }
      }

      return {
        success: true,
        examination: parsed,
        usage: {
          inputTokens: response.usage.input_tokens,
          outputTokens: response.usage.output_tokens
        }
      }
    } catch (error) {
      console.error('[Examiner] Examination error:', error)
      return { success: false, error: error.message }
    }
  }

  /**
   * Mock examination for testing
   */
  _mockExamine(prompt) {
    const isKillQueryRequest = prompt.includes('Kill Queries')

    if (isKillQueryRequest) {
      return {
        success: true,
        examination: {
          web_queries: [
            {
              query_text: "machine learning data processing pipeline",
              type: "exact_match",
              rationale: "Core functionality of the invention"
            },
            {
              query_text: "neural network inference system architecture",
              type: "component",
              rationale: "Key technical component"
            }
          ],
          academic_queries: [
            {
              query_text: "transformer architecture data processing arxiv",
              type: "synonym",
              rationale: "Academic papers on similar technology"
            }
          ],
          patent_queries: [
            {
              query_text: "machine learning inference method claims",
              type: "exact_match",
              rationale: "Direct patent competition"
            }
          ],
          _mock: true
        },
        usage: { inputTokens: 0, outputTokens: 0 }
      }
    }

    return {
      success: true,
      examination: {
        overallSignal: Signal.YELLOW_LIGHT,
        claimAnalysis: [
          {
            claimNumber: 1,
            signal: Signal.YELLOW_LIGHT,
            rejectionType: "103",
            elements: ["processor", "machine learning model", "input data", "output"],
            priorArtMapping: {
              "processor": { reference: "US10000001", quote: "a computing device..." },
              "machine learning model": { reference: "US10000002", quote: "neural network for..." }
            },
            rationale: "Claims 1 appears obvious over US10000001 in view of US10000002. A PHOSITA would be motivated to combine these references.",
            suggestedAmendment: "Add specific technical limitation distinguishing the ML model, e.g., 'wherein the machine learning model comprises a custom attention mechanism for [specific purpose]'"
          },
          {
            claimNumber: 2,
            signal: Signal.GREEN_LIGHT,
            rejectionType: null,
            rationale: "Dependent claim adds sufficient narrowing limitation."
          }
        ],
        summary: {
          greenLight: 1,
          yellowLight: 1,
          redLight: 0,
          criticalIssues: [
            "Independent claim 1 vulnerable to §103 rejection"
          ]
        },
        _mock: true,
        _note: "Configure ANTHROPIC_API_KEY for real examination"
      },
      usage: { inputTokens: 0, outputTokens: 0 }
    }
  }

  /**
   * Calculate overall signal from claim analysis
   * Returns the worst signal found (RED > YELLOW > GREEN)
   */
  calculateSignal(claimAnalysis) {
    const signals = claimAnalysis.map(c => c.signal || this._legacyToSignal(c.verdict))

    if (signals.includes(Signal.RED_LIGHT)) {
      return Signal.RED_LIGHT
    }
    if (signals.includes(Signal.YELLOW_LIGHT)) {
      return Signal.YELLOW_LIGHT
    }
    return Signal.GREEN_LIGHT
  }

  /**
   * Convert legacy verdict to signal (for backwards compatibility)
   */
  _legacyToSignal(verdict) {
    switch (verdict) {
      case 'REJECTED': return Signal.RED_LIGHT
      case 'FLAGGED': return Signal.YELLOW_LIGHT
      case 'PASSED': return Signal.GREEN_LIGHT
      default: return Signal.YELLOW_LIGHT
    }
  }

  /**
   * Normalize examination result to use signals
   * Handles both new signal format and legacy verdict format
   */
  normalizeExamination(examination) {
    if (!examination) return examination

    // If already using signals, return as-is
    if (examination.overallSignal) return examination

    // Convert legacy format
    const normalized = { ...examination }

    // Convert overall verdict
    if (examination.overallVerdict) {
      normalized.overallSignal = this._legacyToSignal(examination.overallVerdict)
      delete normalized.overallVerdict
    }

    // Convert claim verdicts
    if (examination.claimAnalysis) {
      normalized.claimAnalysis = examination.claimAnalysis.map(claim => ({
        ...claim,
        signal: claim.signal || this._legacyToSignal(claim.verdict)
      }))
    }

    // Convert summary
    if (examination.summary) {
      normalized.summary = {
        greenLight: examination.summary.passed || examination.summary.greenLight || 0,
        yellowLight: examination.summary.flagged || examination.summary.yellowLight || 0,
        redLight: examination.summary.rejected || examination.summary.redLight || 0,
        criticalIssues: examination.summary.criticalIssues || []
      }
    }

    return normalized
  }
}

module.exports = { Examiner, EXAMINER_SYSTEM_PROMPT, Signal }

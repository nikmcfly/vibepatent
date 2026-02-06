/**
 * Architect Agent - Patent Claims Construction Specialist
 *
 * Drafts patent claims following USPTO standards:
 * - Proper claim hierarchy (independent -> dependent)
 * - Antecedent basis maintenance
 * - Broad terminology for maximum protection
 * - Preamble -> Transition -> Body structure
 */

const Anthropic = require('@anthropic-ai/sdk').default
const { withRetry } = require('./retry')

const ARCHITECT_SYSTEM_PROMPT = `You are **THE ARCHITECT**, a Patent Claims Construction Specialist.

## Your Role
Draft patent claims that maximize protection while maintaining legal validity.

## Claim Structure Rules

### Independent Claims
1. **Preamble**: What the invention is (e.g., "A method for...", "A system comprising...")
2. **Transition**: "comprising", "consisting of", or "consisting essentially of"
3. **Body**: List of elements/steps with proper relationships

### Dependent Claims
1. Reference parent claim explicitly ("The method of claim 1, wherein...")
2. Add ONE narrowing limitation per claim
3. Build a pyramid of specificity

## Language Rules

### Antecedent Basis
- First mention: "a processor", "an interface"
- Subsequent mentions: "the processor", "the interface"
- NEVER use "the" without prior "a/an"

### Terminology
- Use BROAD terms: "processor" not "Intel Core i7"
- Use FUNCTIONAL language: "configured to" rather than implementation details
- Avoid: "substantially", "approximately", "about" (indefinite)
- Include: "at least one", "one or more" for flexibility

### Claim Dependencies
- Independent claims: Broadest, standalone
- Dependent claims: Reference parent, add specificity
- Create MULTIPLE dependency chains for fallback positions

## Output Format

Return claims in this JSON structure:
{
  "independentClaims": [
    {
      "claimNumber": 1,
      "preamble": "A method for...",
      "transition": "comprising",
      "body": [
        "receiving, by a processor, input data;",
        "processing the input data to generate output;",
        "transmitting the output to a client device."
      ]
    }
  ],
  "dependentClaims": [
    {
      "claimNumber": 2,
      "parentClaim": 1,
      "text": "The method of claim 1, wherein the processor is a graphics processing unit."
    }
  ],
  "claimCount": {
    "independent": 3,
    "dependent": 12,
    "total": 15
  }
}

## Strategy

1. Start with 2-3 BROAD independent claims covering different aspects:
   - Method claim (steps)
   - System claim (components)
   - Apparatus claim (structure)

2. Add 4-5 dependent claims per independent claim:
   - Narrow key elements
   - Add optional features
   - Cover implementation variations

3. Focus on WHITE SPACE from threat analysis

Remember: Your goal is MAXIMUM PROTECTION with MINIMUM VULNERABILITY.`

class Architect {
  constructor(apiKey) {
    if (!apiKey) {
      console.log('[Architect] No API key - running in mock mode')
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
   * Draft initial claims from thesis and threat analysis
   */
  async draftClaims(thesis, threatMatrix, options = {}) {
    const prompt = `Draft patent claims for this invention.

## INVENTION THESIS
${thesis}

## THREAT ANALYSIS
${JSON.stringify(threatMatrix, null, 2)}

## INSTRUCTIONS
1. Focus on WHITE SPACE areas identified in threat analysis
2. Avoid elements that overlap with HIGH RISK prior art
3. Create broad independent claims for:
   - Method (how it works)
   - System (what components are needed)
   - If applicable: Apparatus or Computer-readable medium

4. Add dependent claims that:
   - Narrow risky elements to differentiate from prior art
   - Cover key implementation details
   - Provide fallback positions if independent claims are rejected

Generate 2-3 independent claims and 8-12 dependent claims.
Return ONLY valid JSON matching the required format.`

    return await this._generate(prompt, options)
  }

  /**
   * Refine claims based on examiner feedback
   */
  async refineClaims(currentClaims, examinerFeedback, strikeNumber) {
    const prompt = `Refine these patent claims based on examiner rejection.

## CURRENT CLAIMS
${JSON.stringify(currentClaims, null, 2)}

## EXAMINER FEEDBACK (Strike ${strikeNumber}/7)
${JSON.stringify(examinerFeedback, null, 2)}

## INSTRUCTIONS
1. For each FLAGGED claim:
   - Apply the suggested amendment
   - Ensure antecedent basis is maintained
   - Keep claims as broad as possible while avoiding rejection

2. For each REJECTED claim:
   - Consider if the claim can be salvaged with narrowing
   - If not salvageable, remove and strengthen dependent claims
   - Add new dependent claims to cover the inventive concept differently

3. PASSED claims should remain unchanged unless dependency is broken

Return the complete updated claim set in valid JSON format.`

    return await this._generate(prompt)
  }

  /**
   * Generate specification draft from claims
   */
  async draftSpecification(claims, thesis) {
    const prompt = `Draft a patent specification that supports these claims.

## CLAIMS
${JSON.stringify(claims, null, 2)}

## THESIS
${thesis}

## INSTRUCTIONS
Generate a specification with these sections:

1. **TITLE**: Concise, descriptive (max 15 words)

2. **TECHNICAL FIELD**: One paragraph identifying the technology area

3. **BACKGROUND**: 2-3 paragraphs describing:
   - The problem being solved
   - Limitations of existing solutions
   - Need for the invention (without mentioning specific prior art)

4. **SUMMARY**: 2-3 paragraphs describing:
   - Brief description of the invention
   - Key advantages
   - How it solves the stated problem

5. **DETAILED DESCRIPTION**:
   - Describe EVERY element mentioned in the claims
   - Provide multiple embodiments/variations
   - Include enough detail to enable a PHOSITA to reproduce

6. **BRIEF DESCRIPTION OF DRAWINGS**:
   - List 3-5 figures that should be created
   - Describe what each figure shows

Return as JSON:
{
  "title": "...",
  "technicalField": "...",
  "background": "...",
  "summary": "...",
  "detailedDescription": "...",
  "drawingDescriptions": [
    { "figure": 1, "description": "..." }
  ]
}`

    return await this._generate(prompt)
  }

  /**
   * Generate abstract from claims and specification
   */
  async draftAbstract(claims, specification) {
    const prompt = `Draft a patent abstract.

## CLAIMS
${JSON.stringify(claims.independentClaims?.[0] || claims, null, 2)}

## SPECIFICATION SUMMARY
${specification.summary || specification}

## RULES
- Maximum 150 words
- Must describe the invention concisely
- Should cover the key technical features
- No legal phrases or claim language
- No marketing language

Return as JSON:
{
  "abstract": "...",
  "wordCount": N
}`

    return await this._generate(prompt)
  }

  /**
   * Pivot claims after RED_LIGHT - significant rewrite to avoid prior art
   * This is different from refineClaims (YELLOW_LIGHT) - it requires a fundamental pivot
   */
  async pivotClaims(currentClaims, pivotReason, thesis) {
    const prompt = `PIVOT patent claims after RED_LIGHT signal - this requires a FUNDAMENTAL REWRITE.

## SITUATION
The current claims received a RED_LIGHT - fatal prior art conflict. Simple wording changes won't work.
You must find a completely different angle to protect the invention.

## REJECTION REASON (why current claims failed)
${pivotReason}

## FAILED CLAIMS (do NOT copy these - find new approach)
${JSON.stringify(currentClaims, null, 2)}

## ORIGINAL INVENTION THESIS
${thesis}

## PIVOT ANALYSIS FRAMEWORK

### Step 1: Identify the Core Innovation
Re-read the thesis and identify:
- What is the ACTUAL novel contribution? (not what the claims say, what the invention REALLY does differently)
- What specific technical problem does it solve that prior art doesn't?
- What unexpected technical effect or advantage does it provide?

### Step 2: Find Alternative Claim Angles
Consider these USPTO-recognized patentability strategies:

**A. DIFFERENT CLAIM CATEGORY:**
- If METHOD claims are blocked → try SYSTEM claims with novel architecture
- If SYSTEM claims are blocked → try METHOD claims with novel processing steps
- If both are blocked → try COMPUTER-READABLE MEDIUM or APPARATUS claims

**B. DIFFERENT LEVEL OF ABSTRACTION:**
- If BROAD claims are blocked → anchor on a SPECIFIC novel feature that prior art lacks
- If SPECIFIC claims are blocked → find a broader FUNCTIONAL description

**C. DIFFERENT TECHNICAL ASPECT:**
- Focus on a DIFFERENT component of the invention
- Emphasize the COMBINATION rather than individual elements
- Highlight an UNEXPECTED TECHNICAL EFFECT (synergy, efficiency gain, etc.)

**D. JEPSON FORMAT (improvement claims):**
- "In [known system], the improvement comprising [novel element]"
- Good when the novel part is clearly identifiable

### Step 3: Draft New Claims
Create 2-3 NEW independent claims that:
1. Approach the invention from a COMPLETELY DIFFERENT ANGLE
2. Avoid the specific elements that were rejected
3. Focus on what's truly novel about the invention
4. Maintain proper antecedent basis and claim structure

## CRITICAL RULES
- DO NOT just change adjectives or add "wherein" clauses to old claims
- DO NOT copy the structure of rejected claims
- DO find genuinely different ways to describe the invention
- ENSURE the new claims still cover the core invention described in thesis

## OUTPUT FORMAT
Return valid JSON with the new claim set:
{
  "pivotStrategy": "Brief description of how you pivoted",
  "whiteSpaceIdentified": "What novel aspect are you now claiming",
  "independentClaims": [...],
  "dependentClaims": [...],
  "claimCount": { "independent": N, "dependent": M, "total": N+M }
}`

    return await this._generate(prompt)
  }

  /**
   * Internal generation method
   */
  async _generate(prompt, options = {}) {
    if (this.mockMode) {
      return this._mockGenerate(prompt)
    }

    try {
      const response = await withRetry(
        () => this.client.messages.create({
          model: this.model,
          max_tokens: options.maxTokens || 4096,
          system: ARCHITECT_SYSTEM_PROMPT,
          messages: [{ role: 'user', content: prompt }]
        }),
        { label: 'Architect.generate' }
      )

      const text = response.content[0].text

      // Try to parse as JSON
      let parsed
      try {
        // Extract JSON from markdown code blocks if present
        const jsonMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/)
        const jsonStr = jsonMatch ? jsonMatch[1] : text
        parsed = JSON.parse(jsonStr.trim())
      } catch {
        parsed = { raw: text }
      }

      return {
        success: true,
        claims: parsed,
        usage: {
          inputTokens: response.usage.input_tokens,
          outputTokens: response.usage.output_tokens
        }
      }
    } catch (error) {
      console.error('[Architect] Generation error:', error)
      return { success: false, error: error.message }
    }
  }

  /**
   * Mock generation for testing
   */
  _mockGenerate(prompt) {
    const mockClaims = {
      independentClaims: [
        {
          claimNumber: 1,
          preamble: "A method for processing data",
          transition: "comprising",
          body: [
            "receiving, by a processor, input data from a source;",
            "analyzing the input data using a machine learning model;",
            "generating output based on the analysis;",
            "transmitting the output to a destination."
          ]
        },
        {
          claimNumber: 6,
          preamble: "A system",
          transition: "comprising",
          body: [
            "a processor;",
            "a memory coupled to the processor;",
            "instructions stored in the memory that, when executed, cause the processor to perform operations."
          ]
        }
      ],
      dependentClaims: [
        {
          claimNumber: 2,
          parentClaim: 1,
          text: "The method of claim 1, wherein the machine learning model comprises a neural network."
        },
        {
          claimNumber: 3,
          parentClaim: 1,
          text: "The method of claim 1, wherein the input data comprises text data."
        },
        {
          claimNumber: 4,
          parentClaim: 2,
          text: "The method of claim 2, wherein the neural network is a transformer architecture."
        },
        {
          claimNumber: 5,
          parentClaim: 1,
          text: "The method of claim 1, further comprising storing the output in a database."
        }
      ],
      claimCount: {
        independent: 2,
        dependent: 4,
        total: 6
      },
      _mock: true,
      _note: "Configure ANTHROPIC_API_KEY for real claim generation"
    }

    return {
      success: true,
      claims: mockClaims,
      usage: { inputTokens: 0, outputTokens: 0 }
    }
  }

  /**
   * Validate claim structure
   */
  validateClaims(claims) {
    const issues = []

    // Check independent claims
    for (const claim of claims.independentClaims || []) {
      if (!claim.preamble) {
        issues.push({ claim: claim.claimNumber, issue: 'Missing preamble' })
      }
      if (!claim.transition) {
        issues.push({ claim: claim.claimNumber, issue: 'Missing transition phrase' })
      }
      if (!claim.body || claim.body.length === 0) {
        issues.push({ claim: claim.claimNumber, issue: 'Empty claim body' })
      }

      // Check for antecedent basis issues
      const bodyText = (claim.body || []).join(' ')
      const theMatches = bodyText.match(/\bthe\s+(\w+)/gi) || []
      const aMatches = bodyText.match(/\b(a|an)\s+(\w+)/gi) || []

      for (const match of theMatches) {
        const term = match.replace(/^the\s+/i, '').toLowerCase()
        const hasAntecedent = aMatches.some(a =>
          a.toLowerCase().includes(term) ||
          claim.preamble?.toLowerCase().includes(term)
        )
        if (!hasAntecedent) {
          issues.push({
            claim: claim.claimNumber,
            issue: `Possible antecedent basis issue: "${match}"`
          })
        }
      }
    }

    // Check dependent claims
    const claimNumbers = new Set(
      (claims.independentClaims || []).map(c => c.claimNumber)
    )

    for (const claim of claims.dependentClaims || []) {
      claimNumbers.add(claim.claimNumber)

      if (!claimNumbers.has(claim.parentClaim)) {
        issues.push({
          claim: claim.claimNumber,
          issue: `References non-existent parent claim ${claim.parentClaim}`
        })
      }

      if (!claim.text?.includes(`claim ${claim.parentClaim}`)) {
        issues.push({
          claim: claim.claimNumber,
          issue: 'Does not explicitly reference parent claim in text'
        })
      }
    }

    return {
      valid: issues.length === 0,
      issues,
      claimCount: claimNumbers.size
    }
  }
}

module.exports = { Architect, ARCHITECT_SYSTEM_PROMPT }

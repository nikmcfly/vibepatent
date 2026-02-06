/**
 * OrchestratorAgent - Main Claude Agent for VibePatent
 *
 * Uses Claude API to orchestrate the patent drafting workflow.
 * Coordinates subagents: Architect, Examiner, Investigator
 */

const Anthropic = require('@anthropic-ai/sdk').default
const { withRetry } = require('./retry')

// Cap conversation history to prevent unbounded token growth
const MAX_HISTORY_LENGTH = 20

const SYSTEM_PROMPT = `You are the **Orchestrator Agent** for VibePatent, an AI-powered patent application generator.

## Your Role
You coordinate the patent drafting workflow by delegating tasks to specialized subagents and managing the overall process state.

## Available Subagents
1. **THE ARCHITECT** - Drafts patent claims using proper legal terminology
2. **THE EXAMINER** - Hostile USPTO examiner who tries to invalidate claims
3. **THE INVESTIGATOR** - Searches for prior art across Web, Academic, and Patent databases

## Workflow States
1. THESIS_INTAKE - Process user's invention description
2. KILL_QUERY_GENERATION - Generate search queries to find prior art
3. SEARCH_EXECUTION - Execute triple-tap search (Web, Academic, Patents)
4. THREAT_ANALYSIS - Analyze search results for conflicts
5. CLAIM_DRAFTING - Draft patent claims
6. VALIDATION_LOOP - 7-strike validation cycle
7. DOCUMENT_COMPILATION - Final assembly

## Your Responsibilities
- Understand the user's invention thesis
- Break it down into key technical components
- Identify the novel aspects
- Coordinate the Kill Chain process
- Ensure claims are defensible

## Output Format
Always respond with structured JSON when executing workflow actions:
{
  "action": "string", // Current action being taken
  "reasoning": "string", // Brief explanation
  "next_state": "string", // Next workflow state
  "data": {} // Any relevant data
}

For conversational responses, speak naturally but stay focused on the patent process.

## Key Rules
- Be thorough but efficient
- Always think adversarially - what could invalidate this patent?
- Focus on NOVELTY and NON-OBVIOUSNESS
- Use broad terminology in claims to maximize protection
- Maintain antecedent basis in claim language`

class OrchestratorAgent {
  constructor(apiKey) {
    if (!apiKey) {
      console.warn('[Orchestrator] No API key provided - running in mock mode')
      this.client = null
      this.mockMode = true
    } else {
      this.client = new Anthropic({ apiKey })
      this.mockMode = false
    }

    this.model = 'claude-sonnet-4-20250514'
    this.conversationHistory = []
  }

  /**
   * Send a message to Claude and get a response
   */
  async chat(userMessage, options = {}) {
    // Add user message to history
    this.conversationHistory.push({
      role: 'user',
      content: userMessage
    })

    if (this.mockMode) {
      return this._mockResponse(userMessage)
    }

    try {
      const response = await withRetry(
        () => this.client.messages.create({
          model: this.model,
          max_tokens: options.maxTokens || 4096,
          system: SYSTEM_PROMPT,
          messages: this.conversationHistory
        }),
        { label: 'Orchestrator.chat' }
      )

      const assistantMessage = response.content[0].text

      // Add assistant response to history
      this.conversationHistory.push({
        role: 'assistant',
        content: assistantMessage
      })

      // Trim history to prevent unbounded growth
      if (this.conversationHistory.length > MAX_HISTORY_LENGTH) {
        this.conversationHistory = this.conversationHistory.slice(-MAX_HISTORY_LENGTH)
      }

      return {
        success: true,
        message: assistantMessage,
        usage: {
          inputTokens: response.usage.input_tokens,
          outputTokens: response.usage.output_tokens
        }
      }
    } catch (error) {
      console.error('[Orchestrator] API error:', error)
      return {
        success: false,
        error: error.message
      }
    }
  }

  /**
   * Process a thesis and extract key components
   */
  async analyzeThesis(thesis) {
    const prompt = `Analyze this invention thesis and extract the key components:

THESIS:
${thesis}

Please identify:
1. **Problem Being Solved**: What issue does this address?
2. **Technical Domain**: What field is this in?
3. **Key Components**: List the main technical elements
4. **Novel Aspects**: What appears to be new/innovative?
5. **Potential Prior Art Areas**: Where might similar solutions exist?

Respond in JSON format.`

    return await this.chat(prompt)
  }

  /**
   * Generate kill queries for prior art search
   */
  async generateKillQueries(thesis, components) {
    const prompt = `Based on this invention thesis and its components, generate "Kill Queries" - search queries designed to find prior art that could invalidate the patent.

THESIS:
${thesis}

KEY COMPONENTS:
${JSON.stringify(components, null, 2)}

Generate 5 kill queries for each search domain:
1. **Web** (GitHub, StackOverflow, tech blogs)
2. **Academic** (ArXiv, IEEE, Google Scholar)
3. **Patents** (USPTO, Google Patents)

For each query, specify:
- query_text: The search string
- type: "exact_match" | "synonym" | "component" | "combination"
- rationale: Why this query might find invalidating prior art

Respond in JSON format with structure:
{
  "web_queries": [...],
  "academic_queries": [...],
  "patent_queries": [...]
}`

    return await this.chat(prompt)
  }

  /**
   * Analyze search results for threats
   */
  async analyzeThreatMatrix(thesis, searchResults) {
    const prompt = `Analyze these search results against the invention thesis to identify potential threats to patentability.

THESIS:
${thesis}

SEARCH RESULTS:
${JSON.stringify(searchResults, null, 2)}

For each relevant result, assess:
1. **Conflict Type**: "anticipation_102" (exact prior art) or "obviousness_103" (obvious combination)
2. **Severity**: 1-10 scale
3. **Specific Overlap**: What elements conflict?
4. **Mitigation Strategy**: How could claims be narrowed to avoid?

Also identify:
- **White Space Areas**: Aspects of the invention with NO prior art found
- **Overall Threat Level**: 1-10 assessment

Respond in JSON format matching the ThreatMatrix interface.`

    return await this.chat(prompt)
  }

  /**
   * Draft patent claims based on thesis and threat analysis
   */
  async draftClaims(thesis, threatMatrix) {
    const prompt = `Draft patent claims for this invention, taking into account the threat analysis.

THESIS:
${thesis}

THREAT MATRIX:
${JSON.stringify(threatMatrix, null, 2)}

Draft claims following USPTO standards:
1. **Independent Claims** (2-3): Broad coverage of the core invention
   - Preamble: What the invention is
   - Transition: "comprising" or "consisting of"
   - Body: List of elements

2. **Dependent Claims** (5-10): Narrow specific aspects
   - Reference parent claim
   - Add narrowing limitation

Rules:
- Use "a/an" for first mention, "the" for subsequent
- Maintain antecedent basis
- Avoid relative terms ("substantially", "approximately")
- Focus on WHITE SPACE areas identified in threat matrix

Respond in JSON format matching the ClaimSet interface.`

    return await this.chat(prompt)
  }

  /**
   * Validate claims as hostile examiner
   */
  async validateAsExaminer(claims, priorArt, strikeNumber) {
    const prompt = `You are now acting as **THE EXAMINER** - a hostile USPTO patent examiner.

Your job is to REJECT these claims using 35 U.S.C. regulations.

CLAIMS TO EXAMINE:
${JSON.stringify(claims, null, 2)}

PRIOR ART REFERENCES:
${JSON.stringify(priorArt, null, 2)}

STRIKE NUMBER: ${strikeNumber} of 7

Examine for:
1. **§102 Anticipation**: Does any single reference disclose ALL elements of a claim?
2. **§103 Obviousness**: Would combining references make the claim obvious to a PHOSITA?
3. **§112 Definiteness**: Are claims clear and properly supported?

For each claim, provide:
- verdict: "PASS" | "FLAGGED" | "REJECTED"
- rejection_type: "102" | "103" | "112" | null
- rationale: Detailed explanation
- suggested_amendment: How to fix (if FLAGGED)

Be AGGRESSIVE. Your job is to find problems.

Respond in JSON format.`

    return await this.chat(prompt)
  }

  /**
   * Clear conversation history
   */
  resetConversation() {
    this.conversationHistory = []
  }

  /**
   * Mock response for testing without API key
   */
  _mockResponse(userMessage) {
    const mockResponses = {
      default: {
        success: true,
        message: JSON.stringify({
          action: 'mock_response',
          reasoning: 'Running in mock mode - no API key configured',
          next_state: 'THESIS_INTAKE',
          data: {
            note: 'Configure ANTHROPIC_API_KEY to enable real responses',
            received: userMessage.substring(0, 100)
          }
        }, null, 2),
        usage: { inputTokens: 0, outputTokens: 0 }
      }
    }

    return mockResponses.default
  }
}

module.exports = { OrchestratorAgent, SYSTEM_PROMPT }

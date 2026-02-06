import { createRequire } from 'module'
const require = createRequire(import.meta.url)
const { OrchestratorAgent } = require('./orchestrator')

describe('OrchestratorAgent conversation history', () => {
  let agent

  beforeEach(() => {
    // No API key → mock mode (no real API calls)
    agent = new OrchestratorAgent()
  })

  it('starts with empty conversation history', () => {
    expect(agent.conversationHistory).toHaveLength(0)
  })

  it('adds user message to history on chat', async () => {
    await agent.chat('Hello')
    // Mock mode adds user message but not assistant response
    expect(agent.conversationHistory).toHaveLength(1)
    expect(agent.conversationHistory[0].role).toBe('user')
  })

  it('accumulates messages across multiple chats', async () => {
    await agent.chat('Message 1')
    await agent.chat('Message 2')
    await agent.chat('Message 3')
    expect(agent.conversationHistory).toHaveLength(3)
  })

  it('resetConversation clears all history', async () => {
    await agent.chat('Message 1')
    await agent.chat('Message 2')
    expect(agent.conversationHistory).toHaveLength(2)

    agent.resetConversation()
    expect(agent.conversationHistory).toHaveLength(0)
  })

  it('mock mode returns success with usage', async () => {
    const result = await agent.chat('Test message')
    expect(result.success).toBe(true)
    expect(result.message).toBeDefined()
    expect(result.usage).toEqual({ inputTokens: 0, outputTokens: 0 })
  })
})

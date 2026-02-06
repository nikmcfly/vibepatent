# Changelog

All notable changes to VibePatent will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [0.1.0] - 2026-02-06

### Added
- 7-phase Kill Chain workflow for patent drafting
- Multi-agent system: Orchestrator, Architect, Examiner, Investigator
- 7-Strike adversarial validation loop with signal system (GREEN/YELLOW/RED)
- Triple-tap prior art search (Web, Academic, USPTO Patents)
- Gemini API integration for large-context threat analysis
- Local vault storage (`~/Documents/VibePatent_Vault/`)
- Settings page with API key management
- Real-time workflow progress UI
- Cost tracking and budget limits
- Pause/resume support via state machine
- PPA preview modal with copy-to-clipboard

### Security
- API keys encrypted at rest via Electron safeStorage
- Content Security Policy (no unsafe-eval, object-src none)
- Renderer sandbox enabled with context isolation
- Navigation guards blocking external URLs
- Path traversal prevention on vault operations
- Cryptographic session IDs
- HTTP request timeouts on all external API calls
- Conversation history bounds to prevent token growth

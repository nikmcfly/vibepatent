# Contributing to VibePatent

Thanks for your interest in contributing. This document covers the basics.

## Getting Started

1. Fork the repository
2. Clone your fork
3. Install dependencies: `cd app && npm install`
4. Run the dev server: `npm run dev`

## Development

### Prerequisites

- Node.js 18+
- An Anthropic API key (for testing the full workflow)

### Project Layout

- `app/electron/` — Electron main process (TypeScript)
- `app/src/` — React renderer (TypeScript/TSX)
- `app/agent-srv/` — Agent sidecar (plain JavaScript, runs as child process)

### Commands

```bash
cd app
npm run dev        # Start Electron + Vite dev server
npm run typecheck  # TypeScript check (no emit)
npm run build      # Production build
npm run lint       # ESLint
```

### Before Submitting a PR

1. Run `npm run typecheck` — no errors
2. Run `npm run build` — builds successfully
3. Run `npm audit` — no high/critical vulnerabilities
4. Test manually: launch the app, verify your change works

## Pull Requests

- Keep PRs focused on a single change
- Write a clear description of what and why
- Reference any related issues
- Add tests if the area has test coverage

## Code Style

- TypeScript for Electron and React code
- Plain JS (CommonJS) for the agent sidecar
- No unnecessary abstractions — keep it simple
- Follow existing patterns in the codebase

## Reporting Issues

Use GitHub Issues. Include:

- Steps to reproduce
- Expected vs actual behavior
- OS and Node.js version
- Relevant logs from the developer console (`View > Toggle Developer Tools`)

## Security

If you find a security vulnerability, **do not** open a public issue. See [SECURITY.md](SECURITY.md) for responsible disclosure instructions.

## License

By contributing, you agree that your contributions will be licensed under the Apache License 2.0.

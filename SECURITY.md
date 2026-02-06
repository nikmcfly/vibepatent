# Security Policy

## Supported Versions

| Version | Supported |
|---------|-----------|
| 0.1.x   | Yes       |

## Reporting a Vulnerability

If you discover a security vulnerability in VibePatent, please report it responsibly.

Please report vulnerabilities through [GitHub Issues](https://github.com/nikmcfly/vibepatent/issues) with the **security** label. Include:

1. Description of the vulnerability
2. Steps to reproduce
3. Potential impact
4. Suggested fix (if any)

We will acknowledge receipt within 48 hours and aim to release a fix within 7 days for critical issues.

## Security Model

VibePatent is a local-first desktop application. Key security properties:

- **No cloud backend** — All data stays on your machine
- **BYOK (Bring Your Own Key)** — API keys are yours, stored locally
- **Encrypted key storage** — API keys are encrypted at rest using OS-level encryption (macOS Keychain / Windows DPAPI) via Electron's `safeStorage` API
- **Context isolation** — The renderer process is sandboxed and cannot access Node.js APIs directly
- **Content Security Policy** — Restricts script sources, blocks object embeds, prevents base URI attacks
- **Path validation** — File operations are restricted to the vault directory (`~/Documents/VibePatent_Vault/`)
- **No remote code execution** — Navigation to external URLs is blocked in the app window

## Scope

The following are in scope for security reports:

- API key leakage or exposure
- Renderer process sandbox escapes
- Path traversal in vault operations
- IPC message injection
- CSP bypasses
- Dependency vulnerabilities (critical/high severity)

The following are **out of scope**:

- Issues requiring physical access to the machine
- Social engineering attacks
- Vulnerabilities in third-party APIs (Anthropic, Perplexity, Google)
- Denial of service against the local application

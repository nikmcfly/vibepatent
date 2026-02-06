import { createRequire } from 'module'
import path from 'path'
const require = createRequire(import.meta.url)
const { VaultService } = require('./vault')

describe('VaultService._assertInsideVault', () => {
  let vault

  beforeEach(() => {
    vault = new VaultService()
  })

  it('allows a path inside the vault', () => {
    const testPath = path.join(vault.vaultRoot, 'project-abc', '00_input', 'thesis.md')
    const result = vault._assertInsideVault(testPath)
    expect(result).toBe(path.resolve(testPath))
  })

  it('allows the vault root path itself', () => {
    const result = vault._assertInsideVault(vault.vaultRoot)
    expect(result).toBe(path.resolve(vault.vaultRoot))
  })

  it('throws on path traversal with ../..', () => {
    const malicious = path.join(vault.vaultRoot, '..', '..', 'etc', 'passwd')
    expect(() => vault._assertInsideVault(malicious)).toThrow('Path traversal detected')
  })

  it('throws on absolute path outside vault', () => {
    expect(() => vault._assertInsideVault('/tmp/evil')).toThrow('Path traversal detected')
  })

  it('throws on path that starts with vault name but is a sibling', () => {
    // e.g., VibePatent_Vault_evil should not be allowed
    const sibling = vault.vaultRoot + '_evil'
    expect(() => vault._assertInsideVault(sibling)).toThrow('Path traversal detected')
  })

  it('allows path with double dots in filename (not traversal)', () => {
    const testPath = path.join(vault.vaultRoot, 'project..name', 'file.txt')
    // This resolves inside the vault, so it should be allowed
    const result = vault._assertInsideVault(testPath)
    expect(result).toBe(path.resolve(testPath))
  })

  it('allows deeply nested path inside vault', () => {
    const testPath = path.join(vault.vaultRoot, 'proj', 'sub', 'deep', 'file.json')
    const result = vault._assertInsideVault(testPath)
    expect(result).toBe(path.resolve(testPath))
  })
})

describe('VaultService._generateProjectId', () => {
  let vault

  beforeEach(() => {
    vault = new VaultService()
  })

  it('generates a slug from the project name', () => {
    const id = vault._generateProjectId('My Cool Invention')
    // Should be lowercase, hyphenated
    expect(id).toMatch(/^my-cool-invention-[a-f0-9]{8}$/)
  })

  it('removes special characters', () => {
    const id = vault._generateProjectId('Test!@#$%^&*()Idea')
    // Special chars replaced with hyphens, collapsed
    expect(id).not.toMatch(/[^a-z0-9-]/)
  })

  it('truncates long names to 30 chars for slug portion', () => {
    const longName = 'A Very Long Invention Name That Should Be Truncated To Thirty Characters'
    const id = vault._generateProjectId(longName)
    // slug-hash format, slug is max 30 chars
    const slug = id.replace(/-[a-f0-9]{8}$/, '')
    expect(slug.length).toBeLessThanOrEqual(30)
  })

  it('appends an 8-character hex hash', () => {
    const id = vault._generateProjectId('Test')
    expect(id).toMatch(/-[a-f0-9]{8}$/)
  })

  it('strips leading and trailing hyphens from slug', () => {
    const id = vault._generateProjectId('---test---')
    const slug = id.replace(/-[a-f0-9]{8}$/, '')
    expect(slug).not.toMatch(/^-/)
    expect(slug).not.toMatch(/-$/)
  })
})

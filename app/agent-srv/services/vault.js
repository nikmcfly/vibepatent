/**
 * VaultService - Local filesystem storage for VibePatent projects
 *
 * Structure:
 * ~/Documents/VibePatent_Vault/{projectId}/
 * ├── 00_input/          - Raw user data (thesis.md)
 * ├── 01_active_draft/   - Working iterations (claims_v1.json, spec_draft.md)
 * ├── 02_analysis/       - Agent research (kill_queries.json, threat_matrix.json)
 * ├── 03_validation/     - Examiner reports (strike_1_report.json, etc.)
 * ├── 04_submission/     - Final outputs (final_ppa.pdf)
 * └── 99_logs/           - Audit trails (agent_thoughts.log)
 */

const fs = require('fs').promises
const path = require('path')
const os = require('os')
const crypto = require('crypto')

const VAULT_ROOT = path.join(os.homedir(), 'Documents', 'VibePatent_Vault')

const DIRECTORIES = [
  '00_input',
  '01_active_draft',
  '02_analysis',
  '03_validation',
  '04_submission',
  '99_logs'
]

class VaultService {
  constructor() {
    this.vaultRoot = VAULT_ROOT
  }

  /**
   * Validate that a resolved path stays within the vault root.
   * Prevents path traversal attacks (e.g. projectId = "../../etc")
   */
  _assertInsideVault(fullPath) {
    const resolved = path.resolve(fullPath)
    const vaultResolved = path.resolve(this.vaultRoot)
    if (!resolved.startsWith(vaultResolved + path.sep) && resolved !== vaultResolved) {
      throw new Error('Path traversal detected: access denied')
    }
    return resolved
  }

  /**
   * Initialize the vault root directory
   */
  async init() {
    try {
      await fs.mkdir(this.vaultRoot, { recursive: true })
      console.log(`[Vault] Initialized at: ${this.vaultRoot}`)
      return { success: true, path: this.vaultRoot }
    } catch (error) {
      console.error('[Vault] Init error:', error)
      return { success: false, error: error.message }
    }
  }

  /**
   * Create a new project with full directory structure
   */
  async createProject(name) {
    const projectId = this._generateProjectId(name)
    const projectPath = path.join(this.vaultRoot, projectId)

    try {
      // Create project root
      await fs.mkdir(projectPath, { recursive: true })

      // Create subdirectories
      for (const dir of DIRECTORIES) {
        await fs.mkdir(path.join(projectPath, dir), { recursive: true })
      }

      // Create project manifest
      const manifest = {
        id: projectId,
        name: name,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        status: 'created',
        currentPhase: 'THESIS_INTAKE'
      }

      await this.writeFile(projectId, 'manifest.json', JSON.stringify(manifest, null, 2))

      console.log(`[Vault] Project created: ${projectId}`)
      return { success: true, projectId, path: projectPath, manifest }
    } catch (error) {
      console.error('[Vault] Create project error:', error)
      return { success: false, error: error.message }
    }
  }

  /**
   * List all projects in the vault
   */
  async listProjects() {
    try {
      const entries = await fs.readdir(this.vaultRoot, { withFileTypes: true })
      const projects = []

      for (const entry of entries) {
        // Skip hidden directories like .sessions
        if (entry.isDirectory() && !entry.name.startsWith('.')) {
          try {
            const manifestPath = path.join(this.vaultRoot, entry.name, 'manifest.json')
            const manifestData = await fs.readFile(manifestPath, 'utf-8')
            const manifest = JSON.parse(manifestData)
            projects.push(manifest)
          } catch {
            // Skip directories without valid manifest
            projects.push({ id: entry.name, name: entry.name, status: 'unknown' })
          }
        }
      }

      return { success: true, projects }
    } catch (error) {
      if (error.code === 'ENOENT') {
        return { success: true, projects: [] }
      }
      return { success: false, error: error.message }
    }
  }

  /**
   * Get project details by ID
   */
  async getProject(projectId) {
    try {
      const manifestPath = path.join(this.vaultRoot, projectId, 'manifest.json')
      this._assertInsideVault(manifestPath)
      const manifestData = await fs.readFile(manifestPath, 'utf-8')
      const manifest = JSON.parse(manifestData)
      return { success: true, project: manifest }
    } catch (error) {
      return { success: false, error: error.message }
    }
  }

  /**
   * Delete a project by ID
   */
  async deleteProject(projectId) {
    try {
      const projectPath = path.join(this.vaultRoot, projectId)
      this._assertInsideVault(projectPath)
      await fs.rm(projectPath, { recursive: true, force: true })
      console.log(`[Vault] Project deleted: ${projectId}`)
      return { success: true }
    } catch (error) {
      console.error('[Vault] Delete error:', error)
      return { success: false, error: error.message }
    }
  }

  /**
   * Write a file to a project directory
   */
  async writeFile(projectId, filePath, content) {
    try {
      const fullPath = path.join(this.vaultRoot, projectId, filePath)
      this._assertInsideVault(fullPath)
      const dir = path.dirname(fullPath)

      // Ensure directory exists
      await fs.mkdir(dir, { recursive: true })
      await fs.writeFile(fullPath, content, 'utf-8')

      console.log(`[Vault] Written: ${filePath}`)
      return { success: true, path: fullPath }
    } catch (error) {
      console.error('[Vault] Write error:', error)
      return { success: false, error: error.message }
    }
  }

  /**
   * Read a file from a project directory
   */
  async readFile(projectId, filePath) {
    try {
      const fullPath = path.join(this.vaultRoot, projectId, filePath)
      this._assertInsideVault(fullPath)
      const content = await fs.readFile(fullPath, 'utf-8')
      return { success: true, content }
    } catch (error) {
      return { success: false, error: error.message }
    }
  }

  /**
   * List files in a project subdirectory
   */
  async listFiles(projectId, subDir = '') {
    try {
      const dirPath = path.join(this.vaultRoot, projectId, subDir)
      this._assertInsideVault(dirPath)
      const entries = await fs.readdir(dirPath, { withFileTypes: true })

      const files = entries.map(entry => ({
        name: entry.name,
        isDirectory: entry.isDirectory(),
        path: path.join(subDir, entry.name)
      }))

      return { success: true, files }
    } catch (error) {
      return { success: false, error: error.message }
    }
  }

  /**
   * Update project manifest
   */
  async updateManifest(projectId, updates) {
    try {
      const { project } = await this.getProject(projectId)
      if (!project) {
        return { success: false, error: 'Project not found' }
      }

      const updatedManifest = {
        ...project,
        ...updates,
        updatedAt: new Date().toISOString()
      }

      await this.writeFile(projectId, 'manifest.json', JSON.stringify(updatedManifest, null, 2))
      return { success: true, manifest: updatedManifest }
    } catch (error) {
      return { success: false, error: error.message }
    }
  }

  /**
   * Save thesis input
   */
  async saveThesis(projectId, thesis) {
    const result = await this.writeFile(projectId, '00_input/thesis.md', thesis)
    if (result.success) {
      await this.updateManifest(projectId, { currentPhase: 'THESIS_INTAKE', status: 'in_progress' })
    }
    return result
  }

  /**
   * Save claims draft
   */
  async saveClaims(projectId, claims, version = 1) {
    const filename = `01_active_draft/claims_v${version}.json`
    return await this.writeFile(projectId, filename, JSON.stringify(claims, null, 2))
  }

  /**
   * Save kill queries
   */
  async saveKillQueries(projectId, queries) {
    return await this.writeFile(projectId, '02_analysis/kill_queries.json', JSON.stringify(queries, null, 2))
  }

  /**
   * Save threat matrix
   */
  async saveThreatMatrix(projectId, matrix) {
    return await this.writeFile(projectId, '02_analysis/threat_matrix.json', JSON.stringify(matrix, null, 2))
  }

  /**
   * Save validation report
   */
  async saveValidationReport(projectId, strikeNumber, report) {
    const filename = `03_validation/strike_${strikeNumber}_report.json`
    return await this.writeFile(projectId, filename, JSON.stringify(report, null, 2))
  }

  /**
   * Append to log file
   */
  async appendLog(projectId, message) {
    const timestamp = new Date().toISOString()
    const logLine = `[${timestamp}] ${message}\n`

    try {
      const logPath = path.join(this.vaultRoot, projectId, '99_logs/agent_thoughts.log')
      this._assertInsideVault(logPath)
      await fs.appendFile(logPath, logLine)
      return { success: true }
    } catch (error) {
      // If file doesn't exist, create it
      return await this.writeFile(projectId, '99_logs/agent_thoughts.log', logLine)
    }
  }

  /**
   * Export project as Markdown PPA document
   */
  async exportMarkdown(projectId) {
    try {
      // Load manifest and thesis first
      const [manifestRes, thesisRes, ppaDraftRes] = await Promise.all([
        this.readFile(projectId, 'manifest.json'),
        this.readFile(projectId, '00_input/thesis.md'),
        this.readFile(projectId, '04_submission/ppa_draft.json')
      ])

      const manifest = manifestRes.success ? JSON.parse(manifestRes.content) : {}
      const thesis = thesisRes.success ? thesisRes.content : 'Not available'

      let claims = null
      let specification = null
      let abstract = null

      // Try ppa_draft first (has everything)
      if (ppaDraftRes.success) {
        const ppaDraft = JSON.parse(ppaDraftRes.content)
        claims = ppaDraft.claims
        specification = ppaDraft.specification
        abstract = ppaDraft.abstract
      }

      // Fallback: try to find any claims version (final, then highest version number)
      if (!claims) {
        // First try final
        const finalRes = await this.readFile(projectId, '01_active_draft/claims_final.json')
        if (finalRes.success) {
          try {
            claims = JSON.parse(finalRes.content)
            console.log('[Vault] Using claims_final.json for export')
          } catch (e) {
            // Invalid JSON
          }
        }

        // If no final, find the highest version number
        if (!claims) {
          try {
            const files = await this.listFiles(projectId, '01_active_draft')
            if (files.success && files.files) {
              // Find all claims_vN.json files and get highest version
              const claimFiles = files.files
                .filter(f => f.name.match(/^claims_v\d+\.json$/))
                .sort((a, b) => {
                  const vA = parseInt(a.name.match(/claims_v(\d+)/)?.[1] || '0')
                  const vB = parseInt(b.name.match(/claims_v(\d+)/)?.[1] || '0')
                  return vB - vA // Sort descending
                })

              for (const file of claimFiles) {
                const res = await this.readFile(projectId, `01_active_draft/${file.name}`)
                if (res.success) {
                  try {
                    claims = JSON.parse(res.content)
                    console.log(`[Vault] Using ${file.name} for export`)
                    break
                  } catch (e) {
                    // Invalid JSON, try next
                  }
                }
              }
            }
          } catch (e) {
            console.error('[Vault] Error finding claims files:', e.message)
          }
        }
      }

      // Fallback: try threat matrix for some context
      if (!claims) {
        const threatRes = await this.readFile(projectId, '02_analysis/threat_matrix.json')
        if (threatRes.success) {
          try {
            const threat = JSON.parse(threatRes.content)
            // Use threat matrix info as placeholder
            specification = {
              summary: threat.summary || 'Analysis in progress',
              whiteSpaceAreas: threat.whiteSpaceAreas
            }
          } catch (e) {}
        }
      }

      // Determine status
      const status = manifest.status || 'unknown'
      const isComplete = status === 'completed' || (claims && abstract)

      // Build Markdown document
      const md = this._buildMarkdownPPA({
        projectName: manifest.name || projectId,
        generatedAt: new Date().toISOString(),
        thesis,
        claims,
        specification,
        abstract,
        status,
        isComplete
      })

      // Save to 04_submission
      const filename = '04_submission/ppa_draft.md'
      await this.writeFile(projectId, filename, md)

      const fullPath = path.join(this.vaultRoot, projectId, filename)
      console.log(`[Vault] Exported Markdown: ${fullPath}`)

      return { success: true, path: fullPath, content: md }
    } catch (error) {
      console.error('[Vault] Export error:', error)
      return { success: false, error: error.message }
    }
  }

  /**
   * Build Markdown PPA document
   */
  _buildMarkdownPPA({ projectName, generatedAt, thesis, claims, specification, abstract, status, isComplete }) {
    const lines = []

    // Header
    lines.push(`# Provisional Patent Application`)
    lines.push(``)
    lines.push(`**Title:** ${projectName}`)
    lines.push(`**Generated:** ${new Date(generatedAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}`)
    lines.push(`**Status:** ${isComplete ? 'Complete' : 'Draft (In Progress)'}`)
    lines.push(``)

    if (!isComplete) {
      lines.push(`> **Note:** This is a partial export. The patent analysis is still in progress.`)
      lines.push(`> Some sections may be incomplete or missing.`)
      lines.push(``)
    }

    lines.push(`---`)
    lines.push(``)

    // Abstract
    lines.push(`## Abstract`)
    lines.push(``)
    if (abstract?.text) {
      lines.push(abstract.text)
    } else if (typeof abstract === 'string') {
      lines.push(abstract)
    } else {
      lines.push(`*Abstract not yet generated.*`)
    }
    lines.push(``)
    lines.push(`---`)
    lines.push(``)

    // Field of Invention
    lines.push(`## Field of the Invention`)
    lines.push(``)
    if (specification?.fieldOfInvention) {
      lines.push(specification.fieldOfInvention)
    } else {
      lines.push(`The present invention relates to ${projectName.toLowerCase()}.`)
    }
    lines.push(``)

    // Background
    lines.push(`## Background of the Invention`)
    lines.push(``)
    if (specification?.background) {
      lines.push(specification.background)
    } else {
      lines.push(`### Original Invention Description`)
      lines.push(``)
      lines.push(thesis || '*Not provided*')
    }
    lines.push(``)

    // Summary
    lines.push(`## Summary of the Invention`)
    lines.push(``)
    if (specification?.summary) {
      lines.push(specification.summary)
    } else if (claims?.independentClaims?.[0]) {
      const claim1 = claims.independentClaims[0]
      lines.push(`The present invention provides ${claim1.preamble?.toLowerCase() || 'a method'} ${claim1.transition || 'comprising'} novel features as described herein.`)
    }
    lines.push(``)

    // Detailed Description
    if (specification?.detailedDescription) {
      lines.push(`## Detailed Description of Preferred Embodiments`)
      lines.push(``)
      lines.push(specification.detailedDescription)
      lines.push(``)
    }

    // Claims
    lines.push(`---`)
    lines.push(``)
    lines.push(`## Claims`)
    lines.push(``)
    lines.push(`What is claimed is:`)
    lines.push(``)

    if (claims?.independentClaims) {
      let claimNum = 1

      // Independent claims
      for (const claim of claims.independentClaims) {
        lines.push(`**${claimNum}.** ${this._formatClaim(claim)}`)
        lines.push(``)

        // Find dependent claims for this independent claim
        const dependents = claims.dependentClaims?.filter(d => d.dependsOn === claim.claimNumber) || []
        for (const dep of dependents) {
          claimNum++
          lines.push(`**${claimNum}.** ${this._formatDependentClaim(dep, claim.claimNumber)}`)
          lines.push(``)
        }

        claimNum++
      }

      // Any remaining dependent claims
      const usedDeps = new Set(claims.dependentClaims?.filter(d =>
        claims.independentClaims.some(i => i.claimNumber === d.dependsOn)
      ).map(d => d.claimNumber) || [])

      for (const dep of (claims.dependentClaims || [])) {
        if (!usedDeps.has(dep.claimNumber)) {
          lines.push(`**${claimNum}.** ${this._formatDependentClaim(dep, dep.dependsOn)}`)
          lines.push(``)
          claimNum++
        }
      }
    } else {
      lines.push(`*Claims not yet generated.*`)
    }

    // Footer
    lines.push(`---`)
    lines.push(``)
    lines.push(`*This document was generated by VibePatent AI. It is a draft for review purposes only.*`)
    lines.push(`*Consult a qualified patent attorney before filing.*`)
    lines.push(``)

    return lines.join('\n')
  }

  /**
   * Format an independent claim
   */
  _formatClaim(claim) {
    const parts = []

    if (claim.preamble) {
      parts.push(claim.preamble)
    }

    if (claim.transition) {
      parts.push(claim.transition + ':')
    }

    if (claim.body && Array.isArray(claim.body)) {
      for (let i = 0; i < claim.body.length; i++) {
        const letter = String.fromCharCode(97 + i) // a, b, c...
        parts.push(`\n   (${letter}) ${claim.body[i]}`)
      }
    } else if (claim.body) {
      parts.push(claim.body)
    }

    return parts.join(' ')
  }

  /**
   * Format a dependent claim
   */
  _formatDependentClaim(claim, dependsOn) {
    let text = `The ${claim.claimType || 'method'} of claim ${dependsOn}, `

    if (claim.wherein) {
      text += `wherein ${claim.wherein}`
    } else if (claim.furtherComprising) {
      text += `further comprising ${claim.furtherComprising}`
    } else if (claim.body) {
      text += claim.body
    }

    return text
  }

  /**
   * Generate a project ID from name
   */
  _generateProjectId(name) {
    const slug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .substring(0, 30)

    const hash = crypto.randomBytes(4).toString('hex')
    return `${slug}-${hash}`
  }
}

module.exports = { VaultService, VAULT_ROOT, DIRECTORIES }

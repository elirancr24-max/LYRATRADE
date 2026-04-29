import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { resolve, dirname } from 'node:path'
import type { BrainExportState } from '../../../domain/brain/types.js'
import type { IBrainStore } from '../interfaces.js'

const BRAIN_DIR = resolve('data', 'brain')
const BRAIN_FILE = resolve(BRAIN_DIR, 'commit.json')
const FRONTAL_LOBE_FILE = resolve(BRAIN_DIR, 'frontal-lobe.md')
const PERSONA_FILE = resolve(BRAIN_DIR, 'persona.md')
const PERSONA_DEFAULT = resolve('default', 'persona.default.md')
const HEARTBEAT_FILE = resolve(BRAIN_DIR, 'heartbeat.md')
const HEARTBEAT_DEFAULT = resolve('default', 'heartbeat.default.md')

async function readWithDefault(primary: string, fallback: string): Promise<string> {
  const text = await readFile(primary, 'utf-8').catch(() => null)
  if (text !== null) return text
  return readFile(fallback, 'utf-8').catch(() => '')
}

/**
 * File-based brain store ג€” wraps the existing data/brain/ file structure.
 * userId is ignored in file mode (single-user).
 */
export class FileBrainStore implements IBrainStore {
  async loadExport(_userId: string): Promise<BrainExportState | null> {
    try {
      const raw = await readFile(BRAIN_FILE, 'utf-8')
      return JSON.parse(raw) as BrainExportState
    } catch {
      return null
    }
  }

  async saveExport(_userId: string, state: BrainExportState): Promise<void> {
    await mkdir(BRAIN_DIR, { recursive: true })
    await writeFile(BRAIN_FILE, JSON.stringify(state, null, 2))
    await writeFile(FRONTAL_LOBE_FILE, state.state.frontalLobe)
  }

  async loadPersona(_userId: string): Promise<string> {
    return readWithDefault(PERSONA_FILE, PERSONA_DEFAULT)
  }

  async savePersona(_userId: string, content: string): Promise<void> {
    await mkdir(BRAIN_DIR, { recursive: true })
    await writeFile(PERSONA_FILE, content)
  }

  async loadHeartbeatInstructions(_userId: string): Promise<string> {
    return readWithDefault(HEARTBEAT_FILE, HEARTBEAT_DEFAULT)
  }

  async saveHeartbeatInstructions(_userId: string, content: string): Promise<void> {
    await mkdir(BRAIN_DIR, { recursive: true })
    await writeFile(HEARTBEAT_FILE, content)
  }
}


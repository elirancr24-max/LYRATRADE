import type { Config } from '../../config.js'
import { loadConfig, writeConfigSection, validSections } from '../../config.js'
import type { IConfigStore } from '../interfaces.js'

/**
 * File-based config store ג€” thin wrapper around the existing loadConfig /
 * writeConfigSection functions. userId is ignored in file mode (single-user).
 */
export class FileConfigStore implements IConfigStore {
  async loadAll(_userId?: string): Promise<Config> {
    return loadConfig()
  }

  async loadSection<K extends keyof Config>(section: K, _userId?: string): Promise<Config[K]> {
    const config = await loadConfig()
    return config[section]
  }

  async writeSection<K extends keyof Config>(
    section: K,
    data: unknown,
    _userId?: string,
  ): Promise<Config[K]> {
    if (!validSections.includes(section as never)) {
      throw new Error(`Unknown config section: ${section as string}`)
    }
    return writeConfigSection(section as never, data) as Promise<Config[K]>
  }

  // Personal API key is stored in the AI provider profile in file mode.
  // The Supabase Vault implementation overrides this with encrypted storage.
  async getPersonalApiKey(_userId: string): Promise<string | null> {
    return null
  }

  async setPersonalApiKey(_userId: string, _key: string): Promise<void> {
    // No-op in file mode ג€” key is stored directly in the aiProvider profile config.
  }
}


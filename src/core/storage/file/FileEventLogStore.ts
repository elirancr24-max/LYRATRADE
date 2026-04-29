import type { EventLog, EventLogEntry, EventLogQueryResult } from '../../event-log.js'
import type { IEventLogStore } from '../interfaces.js'

/**
 * File-based event log store ג€” thin wrapper around the existing EventLog instance.
 * userId filtering is not supported in file mode (all events are visible to all).
 *
 * The EventLog instance is created externally (in main.ts) and passed in here
 * so it can be shared with the rest of the system.
 */
export class FileEventLogStore implements IEventLogStore {
  constructor(private readonly log: EventLog) {}

  async append(entry: Omit<EventLogEntry, 'seq'>, _userId?: string): Promise<EventLogEntry> {
    return this.log.append(entry.type, entry.payload, { causedBy: entry.causedBy })
  }

  recent(opts: {
    afterSeq?: number
    limit?: number
    type?: string
    userId?: string
  }): EventLogEntry[] {
    // userId filtering is a no-op in file mode
    return this.log.recent({ afterSeq: opts.afterSeq, limit: opts.limit, type: opts.type })
  }

  async query(opts: {
    page?: number
    pageSize?: number
    type?: string
    userId?: string
  }): Promise<EventLogQueryResult> {
    // userId filtering is a no-op in file mode
    return this.log.query({ page: opts.page, pageSize: opts.pageSize, type: opts.type })
  }

  subscribe(listener: (entry: EventLogEntry) => void): () => void {
    return this.log.subscribe(listener)
  }

  subscribeType<T>(type: string, listener: (entry: EventLogEntry<T>) => void): () => void {
    return this.log.subscribeType(type, listener as (entry: EventLogEntry) => void)
  }
}


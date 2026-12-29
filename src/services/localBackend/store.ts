import { createSeedState, DB_VERSION, type LocalDatabaseState } from './seed'

const DB_STORAGE_KEY = 'freeslot_trusted_db_v1'
const SESSION_STORAGE_KEY = 'freeslot_auth_session_v1'
const CHANNEL_NAME = 'freeslot_realtime_sync_v1'

type ChangeListener = () => void

class LocalRealtimeStore {
  private readonly listeners = new Set<ChangeListener>()
  private readonly channel: BroadcastChannel | null
  private memoryFallback: LocalDatabaseState | null = null

  constructor() {
    this.channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(CHANNEL_NAME) : null

    if (this.channel) {
      this.channel.onmessage = () => {
        this.emit()
      }
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('storage', (event) => {
        if (event.key === DB_STORAGE_KEY) {
          this.emit()
        }
      })
    }
  }

  subscribe(listener: ChangeListener): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  private emit(): void {
    for (const listener of this.listeners) {
      listener()
    }
  }

  read(): LocalDatabaseState {
    try {
      const raw = window.localStorage.getItem(DB_STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as LocalDatabaseState
        if (parsed && parsed.version === DB_VERSION && parsed.society) {
          return parsed
        }
      }
    } catch {
      if (this.memoryFallback) return structuredClone(this.memoryFallback)
    }

    const seeded = createSeedState()
    this.write(seeded, false)
    return seeded
  }

  write(next: LocalDatabaseState, broadcast = true): void {
    this.memoryFallback = structuredClone(next)
    try {
      window.localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(next))
    } catch {
      // Fallback kept in memory if storage quota/privacy blocks localStorage
    }
    if (broadcast) {
      this.emit()
      this.channel?.postMessage({ updatedAt: Date.now() })
    }
  }

  /**
   * Simulates an atomic backend Firestore transaction: reads the freshest snapshot,
   * runs the mutation synchronously without yielding, and commits & broadcasts.
   */
  transaction<T>(fn: (db: LocalDatabaseState) => { result: T; changed: boolean }): T {
    const db = this.read()
    const { result, changed } = fn(db)
    if (changed) {
      this.write(db, true)
    }
    return result
  }

  reset(): LocalDatabaseState {
    const seeded = createSeedState()
    this.write(seeded, true)
    return seeded
  }

  readSession<T>(): T | null {
    try {
      // Use sessionStorage so different browser tabs can stay signed in as
      // Resident, Helper, and Admin simultaneously during live judging!
      const raw = window.sessionStorage.getItem(SESSION_STORAGE_KEY)
      if (!raw) return null
      return JSON.parse(raw) as T
    } catch {
      return null
    }
  }

  writeSession<T>(session: T | null): void {
    try {
      if (!session) {
        window.sessionStorage.removeItem(SESSION_STORAGE_KEY)
      } else {
        window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session))
      }
    } catch {
      // ignore storage errors
    }
  }
}

export const localStore = new LocalRealtimeStore()

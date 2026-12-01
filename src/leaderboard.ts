export interface LeaderboardEntry {
  name: string
  score: number
  averageTime?: number
  accuracy?: number
  recordedAt?: string
  id?: string
}

export const LEADERBOARD_STORAGE_KEY = 'leaderboard'
export const LEADERBOARD_LIMIT = 5
export const LEADERBOARD_CHANNEL_NAME = 'call-clutch-leaderboard'

export function isValidPlayerName(name: unknown): name is string {
  return typeof name === 'string' && name.trim().length > 0
}

function normalizeEntry(value: unknown): LeaderboardEntry | null {
  if (typeof value !== 'object' || value === null) return null
  const entry = value as Record<string, unknown>
  if (!isValidPlayerName(entry.name) || typeof entry.score !== 'number' || !Number.isFinite(entry.score)) return null
  return {
    name: entry.name.trim(),
    score: entry.score,
    ...(typeof entry.averageTime === 'number' && Number.isFinite(entry.averageTime) && entry.averageTime >= 0 ? { averageTime: roundAverageTime(entry.averageTime) } : {}),
    ...(typeof entry.accuracy === 'number' && Number.isFinite(entry.accuracy) && entry.accuracy >= 0 && entry.accuracy <= 100 ? { accuracy: entry.accuracy } : {}),
    ...(typeof entry.recordedAt === 'string' && Number.isFinite(Date.parse(entry.recordedAt)) ? { recordedAt: entry.recordedAt } : {}),
    ...(typeof entry.id === 'string' && entry.id.length > 0 ? { id: entry.id } : {}),
  }
}

function roundAverageTime(averageTime: number): number {
  return Math.round((averageTime + Number.EPSILON) * 100) / 100
}

export function formatAverageTime(averageTime: number | undefined): string {
  return typeof averageTime === 'number' && Number.isFinite(averageTime) && averageTime >= 0 ? `${averageTime.toFixed(2)}s` : '—'
}

function topEntries(entries: LeaderboardEntry[]): LeaderboardEntry[] {
  return entries
    .map((entry, index) => ({ entry, index }))
    .sort((a, b) => {
      const scoreOrder = b.entry.score - a.entry.score
      if (scoreOrder !== 0) return scoreOrder
      if (a.entry.averageTime === undefined && b.entry.averageTime !== undefined) return 1
      if (a.entry.averageTime !== undefined && b.entry.averageTime === undefined) return -1
      if (a.entry.averageTime !== undefined && b.entry.averageTime !== undefined && a.entry.averageTime !== b.entry.averageTime) {
        return a.entry.averageTime - b.entry.averageTime
      }
      if (!a.entry.recordedAt && b.entry.recordedAt) return 1
      if (a.entry.recordedAt && !b.entry.recordedAt) return -1
      if (a.entry.recordedAt && b.entry.recordedAt) {
        const timeOrder = Date.parse(a.entry.recordedAt) - Date.parse(b.entry.recordedAt)
        if (timeOrder !== 0) return timeOrder
      }
      return a.index - b.index
    })
    .slice(0, LEADERBOARD_LIMIT)
    .map(({ entry }) => entry)
}

export function loadLeaderboard(): LeaderboardEntry[] {
  try {
    const raw = globalThis.localStorage.getItem(LEADERBOARD_STORAGE_KEY)
    if (raw === null) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return topEntries(parsed.map(normalizeEntry).filter((entry): entry is LeaderboardEntry => entry !== null))
  } catch {
    return []
  }
}

function createEntryId(): string {
  try {
    if (typeof globalThis.crypto?.randomUUID === 'function') return globalThis.crypto.randomUUID()
  } catch {
    // Fall back when secure random IDs are unavailable.
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function publishLeaderboardUpdate(): void {
  try {
    if (typeof globalThis.BroadcastChannel !== 'function') return
    const channel = new globalThis.BroadcastChannel(LEADERBOARD_CHANNEL_NAME)
    channel.postMessage({ type: 'updated' })
    channel.close()
  } catch {
    // Storage events remain available when BroadcastChannel is blocked.
  }
}

export function saveScore(name: string, score: number, accuracy?: number, recordedAt?: string): LeaderboardEntry[]
export function saveScore(name: string, score: number, accuracy?: number, averageTime?: number, recordedAt?: string): LeaderboardEntry[]
export function saveScore(
  name: string,
  score: number,
  accuracy?: number,
  averageTimeOrRecordedAt: number | string = new Date().toISOString(),
  recordedAt = new Date().toISOString(),
): LeaderboardEntry[] {
  const entries = loadLeaderboard()
  const averageTime = typeof averageTimeOrRecordedAt === 'number' ? averageTimeOrRecordedAt : undefined
  const timestamp = typeof averageTimeOrRecordedAt === 'string' ? averageTimeOrRecordedAt : recordedAt
  const entry = normalizeEntry({ name, score, accuracy, averageTime, recordedAt: timestamp, id: createEntryId() })
  if (!entry) return entries
  const updated = topEntries([...entries, entry])
  try {
    globalThis.localStorage.setItem(LEADERBOARD_STORAGE_KEY, JSON.stringify(updated))
    publishLeaderboardUpdate()
  } catch {
    // Return the calculated leaderboard even when persistence is unavailable.
  }
  return updated
}

export function clearLeaderboard(): boolean {
  try {
    globalThis.localStorage.removeItem(LEADERBOARD_STORAGE_KEY)
    publishLeaderboardUpdate()
    return true
  } catch {
    return false
  }
}

type LeaderboardEventTarget = Pick<Window, 'addEventListener' | 'removeEventListener'>

export function subscribeToLeaderboard(onChange: (entries: LeaderboardEntry[]) => void, target: LeaderboardEventTarget = window): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key === LEADERBOARD_STORAGE_KEY || event.key === null) onChange(loadLeaderboard())
  }
  target.addEventListener('storage', onStorage)

  let channel: BroadcastChannel | null = null
  try {
    if (typeof globalThis.BroadcastChannel === 'function') {
      channel = new globalThis.BroadcastChannel(LEADERBOARD_CHANNEL_NAME)
      channel.onmessage = () => onChange(loadLeaderboard())
    }
  } catch {
    channel = null
  }

  return () => {
    target.removeEventListener('storage', onStorage)
    channel?.close()
  }
}
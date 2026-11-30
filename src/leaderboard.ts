export interface LeaderboardEntry {
  name: string
  score: number
}

export const LEADERBOARD_STORAGE_KEY = 'leaderboard'
export const LEADERBOARD_LIMIT = 5

export function isValidPlayerName(name: unknown): name is string {
  return typeof name === 'string' && name.trim().length > 0
}

function normalizeEntry(value: unknown): LeaderboardEntry | null {
  if (typeof value !== 'object' || value === null) return null
  const entry = value as Record<string, unknown>
  if (!isValidPlayerName(entry.name) || typeof entry.score !== 'number' || !Number.isFinite(entry.score)) return null
  return { name: entry.name.trim(), score: entry.score }
}

function topEntries(entries: LeaderboardEntry[]): LeaderboardEntry[] {
  return entries.sort((a, b) => b.score - a.score).slice(0, LEADERBOARD_LIMIT)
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

export function saveScore(name: string, score: number): LeaderboardEntry[] {
  const entries = loadLeaderboard()
  const entry = normalizeEntry({ name, score })
  if (!entry) return entries
  const updated = topEntries([...entries, entry])
  try {
    globalThis.localStorage.setItem(LEADERBOARD_STORAGE_KEY, JSON.stringify(updated))
  } catch {
    // Return the calculated leaderboard even when persistence is unavailable.
  }
  return updated
}
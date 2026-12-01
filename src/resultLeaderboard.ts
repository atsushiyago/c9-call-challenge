import { formatAverageTime, type LeaderboardEntry } from './leaderboard.ts'

export interface ResultLeaderboardRow {
  rank: string
  name: string
  score: string
}

export function getResultLeaderboardRows(entries: LeaderboardEntry[]): ResultLeaderboardRow[] {
  return entries.map((entry, index) => ({
    rank: `${index + 1}.`,
    name: entry.name,
    score: `${entry.score} PTS / ${formatAverageTime(entry.averageTime)}`,
  }))
}

export function createScoreRegistrationGate() {
  let attempted = false

  return {
    run(action: () => void): boolean {
      if (attempted) return false
      attempted = true
      action()
      return true
    },
    reset() {
      attempted = false
    },
  }
}
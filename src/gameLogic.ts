export type Rating = 'optimal' | 'viable' | 'risky' | 'blunder'
export type RatedAnswer = { rating: Rating; baseScore: number }
export type Waypoint = { x: number; y: number; t: number }
export type Position = { x: number; y: number }

export const ANSWER_TIME_LIMIT = 15
export const OBSERVATION_TIME = 3

export function remainingAnswerTime(started: number, now: number): number {
  return Math.max(0, Math.min(ANSWER_TIME_LIMIT, ANSWER_TIME_LIMIT + OBSERVATION_TIME - (now - started) / 1000))
}

export function calculateScore(answer: RatedAnswer | null, secondsRemaining: number, previousCombo: number): { points: number; combo: number } {
  if (!answer || secondsRemaining <= 0) return { points: 0, combo: 0 }
  const remaining = Math.min(ANSWER_TIME_LIMIT, secondsRemaining)
  const bonus = answer.rating === 'optimal' ? Math.ceil(remaining * 10)
    : answer.rating === 'viable' ? Math.ceil(remaining * 5) : 0
  return {
    points: answer.rating === 'blunder' ? 0 : answer.baseScore + bonus,
    combo: answer.rating === 'optimal' || answer.rating === 'viable' ? previousCombo + 1 : 0,
  }
}

export function interpolateWaypoints(waypoints: readonly Waypoint[], time: number): Position | null {
  if (waypoints.length === 0) return null
  const sorted = [...waypoints].sort((a, b) => a.t - b.t)
  if (time < sorted[0].t) return { x: sorted[0].x, y: sorted[0].y }
  for (let i = 1; i < sorted.length; i++) {
    if (time < sorted[i].t) {
      const start = sorted[i - 1]
      const end = sorted[i]
      const fraction = (time - start.t) / (end.t - start.t)
      return { x: start.x + (end.x - start.x) * fraction, y: start.y + (end.y - start.y) * fraction }
    }
  }
  const last = sorted[sorted.length - 1]
  return { x: last.x, y: last.y }
}
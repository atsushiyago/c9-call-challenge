export type ResultRating = 'optimal' | 'viable' | 'risky' | 'blunder'

export type RatingSummary = {
  counts: Record<ResultRating, number>
  baseScorePercent: number
}

const ratingPoints: Record<ResultRating, number> = {
  optimal: 100,
  viable: 60,
  risky: 25,
  blunder: 0,
}

export function summarizeRatings(ratings: readonly (ResultRating | null)[]): RatingSummary {
  const counts: Record<ResultRating, number> = { optimal: 0, viable: 0, risky: 0, blunder: 0 }
  let baseScore = 0

  for (const rating of ratings) {
    if (rating === null) continue
    counts[rating] += 1
    baseScore += ratingPoints[rating]
  }

  return {
    counts,
    baseScorePercent: ratings.length ? Math.round(baseScore / ratings.length) : 0,
  }
}

export function getResultTier(baseScorePercent: number): 'clutch' | 'solid' | 'tough' {
  if (baseScorePercent >= 80) return 'clutch'
  if (baseScorePercent >= 50) return 'solid'
  return 'tough'
}
export function createCountdownStartGate(observationDurationMs: number) {
  let played = false
  return (elapsedMs: number, hasAnswered: boolean) => {
    if (played) return false
    if (hasAnswered) {
      played = true
      return false
    }
    if (elapsedMs < observationDurationMs) return false
    played = true
    return true
  }
}
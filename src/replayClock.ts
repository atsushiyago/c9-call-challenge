export type ReplayClock = { startedAt: number }

export const REPLAY_DURATION_SECONDS = 3

export function createReplayClock(startedAt: number): ReplayClock {
  return { startedAt }
}

export function resetReplayClock(clock: ReplayClock, now: number): ReplayClock {
  return { ...clock, startedAt: now }
}

export function getReplayElapsed(clock: ReplayClock, now: number): number {
  return Math.min(REPLAY_DURATION_SECONDS, Math.max(0, (now - clock.startedAt) / 1000))
}
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createReplayClock, getReplayElapsed, resetReplayClock } from '../src/replayClock.ts'

test('replay reset starts a fresh animation after partial or completed playback', () => {
  let clock = createReplayClock(1000)
  assert.equal(getReplayElapsed(clock, 2500), 1.5)

  clock = resetReplayClock(clock, 2500)
  assert.equal(getReplayElapsed(clock, 2500), 0)
  assert.equal(getReplayElapsed(clock, 3000), 0.5)

  clock = resetReplayClock(clock, 8000)
  assert.equal(getReplayElapsed(clock, 8000), 0)
  assert.equal(getReplayElapsed(clock, 12000), 3)
})

test('replay elapsed time is bounded to the animation window', () => {
  const clock = createReplayClock(5000)
  assert.equal(getReplayElapsed(clock, 4000), 0)
  assert.equal(getReplayElapsed(clock, 9000), 3)
})
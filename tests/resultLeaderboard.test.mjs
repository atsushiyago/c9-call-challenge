import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createScoreRegistrationGate, getResultLeaderboardRows } from '../src/resultLeaderboard.ts'

test('projects explicit ranks and readable scores with and without average time', () => {
  assert.deepEqual(getResultLeaderboardRows([
    { name: 'Fast Player', score: 125, averageTime: 1.89 },
    { name: 'Legacy Player', score: 90 },
  ]), [
    { rank: '1.', name: 'Fast Player', score: '125 PTS / 1.89s' },
    { rank: '2.', name: 'Legacy Player', score: '90 PTS / —' },
  ])
})

test('allows one registration per run and can be reset for a new result', () => {
  const gate = createScoreRegistrationGate()
  let registrations = 0

  assert.equal(gate.run(() => registrations++), true)
  assert.equal(gate.run(() => registrations++), false)
  assert.equal(registrations, 1)

  gate.reset()
  assert.equal(gate.run(() => registrations++), true)
  assert.equal(registrations, 2)
})
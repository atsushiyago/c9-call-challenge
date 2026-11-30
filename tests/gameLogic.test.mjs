import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ANSWER_TIME_LIMIT, calculateScore, interpolateWaypoints, remainingAnswerTime } from '../src/gameLogic.ts'

test('answer time pauses during observation and continues through replays', () => {
  const started = 1000
  assert.equal(ANSWER_TIME_LIMIT, 15)
  assert.equal(remainingAnswerTime(started, started), 15)
  assert.equal(remainingAnswerTime(started, 2500), 15)
  assert.equal(remainingAnswerTime(started, 3999), 15)
  assert.equal(remainingAnswerTime(started, 4000), 15)
  assert.equal(remainingAnswerTime(started, 4001), 14.999)
  // Replaying the map does not change the round start time.
  assert.equal(remainingAnswerTime(started, 6000), 13)
  assert.ok(Math.abs(remainingAnswerTime(started, 18999) - 0.001) < 1e-10)
  assert.equal(remainingAnswerTime(started, 19000), 0)
  assert.equal(remainingAnswerTime(started, 20000), 0)
  assert.equal(remainingAnswerTime(started, 0), 15)
})

test('speed bonus uses at most the 15-second answer window', () => {
  assert.deepEqual(calculateScore({ rating: 'optimal', baseScore: 100 }, 15, 0), { points: 250, combo: 1 })
  assert.deepEqual(calculateScore({ rating: 'viable', baseScore: 60 }, 15, 0), { points: 135, combo: 1 })
  assert.deepEqual(calculateScore({ rating: 'optimal', baseScore: 100 }, 20, 0), { points: 250, combo: 1 })
  assert.deepEqual(calculateScore({ rating: 'optimal', baseScore: 100 }, 0.01, 0), { points: 101, combo: 1 })
})

test('awards speed bonuses only for optimal and viable calls', () => {
  assert.deepEqual(calculateScore({ rating: 'optimal', baseScore: 100 }, 2, 3), { points: 120, combo: 4 })
  assert.deepEqual(calculateScore({ rating: 'viable', baseScore: 60 }, 2, 3), { points: 70, combo: 4 })
  assert.deepEqual(calculateScore({ rating: 'risky', baseScore: 25 }, 9.9, 3), { points: 25, combo: 0 })
  assert.deepEqual(calculateScore({ rating: 'blunder', baseScore: 0 }, 9.9, 3), { points: 0, combo: 0 })
  assert.deepEqual(calculateScore({ rating: 'optimal', baseScore: 100 }, 10, 0), { points: 200, combo: 1 })
})

test('timeouts award nothing and reset the combo', () => {
  assert.deepEqual(calculateScore(null, 5, 3), { points: 0, combo: 0 })
  assert.deepEqual(calculateScore({ rating: 'optimal', baseScore: 100 }, 0, 3), { points: 0, combo: 0 })
  assert.deepEqual(calculateScore({ rating: 'viable', baseScore: 50 }, -1, 3), { points: 0, combo: 0 })
})

test('interpolates by time, clamps endpoints, and does not mutate waypoints', () => {
  const waypoints = [{ t: 4, x: 20, y: 30 }, { t: 0, x: 0, y: 10 }, { t: 2, x: 10, y: 20 }]
  const original = structuredClone(waypoints)
  assert.deepEqual(interpolateWaypoints(waypoints, -1), { x: 0, y: 10 })
  assert.deepEqual(interpolateWaypoints(waypoints, 1), { x: 5, y: 15 })
  assert.deepEqual(interpolateWaypoints(waypoints, 2), { x: 10, y: 20 })
  assert.deepEqual(interpolateWaypoints(waypoints, 5), { x: 20, y: 30 })
  assert.deepEqual(waypoints, original)
})

test('handles empty, single and simultaneous waypoints', () => {
  assert.equal(interpolateWaypoints([], 0), null)
  assert.deepEqual(interpolateWaypoints([{ t: 2, x: 3, y: 4 }], 100), { x: 3, y: 4 })
  const waypoints = [{ t: 0, x: 0, y: 0 }, { t: 1, x: 1, y: 1 }, { t: 1, x: 3, y: 3 }, { t: 2, x: 5, y: 5 }]
  assert.deepEqual(interpolateWaypoints(waypoints, 1), { x: 3, y: 3 })
  assert.deepEqual(interpolateWaypoints(waypoints, 1.5), { x: 4, y: 4 })
  assert.deepEqual(interpolateWaypoints([{ t: 1, x: 1, y: 1 }, { t: 1, x: 2, y: 2 }], 1), { x: 2, y: 2 })
})
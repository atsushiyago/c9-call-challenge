import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { clearLeaderboard, formatAverageTime, LEADERBOARD_CHANNEL_NAME, LEADERBOARD_STORAGE_KEY, isValidPlayerName, loadLeaderboard, saveScore, subscribeToLeaderboard } from '../src/leaderboard.ts'

const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
const originalBroadcastChannel = Object.getOwnPropertyDescriptor(globalThis, 'BroadcastChannel')

function storage(initial = null) {
  let value = initial
  return {
    getItem: key => key === LEADERBOARD_STORAGE_KEY ? value : null,
    setItem: (key, next) => { if (key === LEADERBOARD_STORAGE_KEY) value = next },
    removeItem: key => { if (key === LEADERBOARD_STORAGE_KEY) value = null },
  }
}

function useStorage(value) {
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value })
}

afterEach(() => {
  if (originalStorage) Object.defineProperty(globalThis, 'localStorage', originalStorage)
  else delete globalThis.localStorage
  if (originalBroadcastChannel) Object.defineProperty(globalThis, 'BroadcastChannel', originalBroadcastChannel)
  else delete globalThis.BroadcastChannel
})

test('sorts scores, keeps existing ties first, limits to five and persists', () => {
  useStorage(storage())
  for (const [name, score] of [['A', 1], ['B', 5], ['C', 3], ['D', 5], ['E', 2], ['F', 4], ['G', 5]]) {
    saveScore(name, score)
  }
  assert.deepEqual(loadLeaderboard().map(({ name, score }) => ({ name, score })), [
    { name: 'B', score: 5 }, { name: 'D', score: 5 }, { name: 'G', score: 5 },
    { name: 'F', score: 4 }, { name: 'C', score: 3 },
  ])
})

test('validates names and scores and trims valid names', () => {
  useStorage(storage())
  assert.equal(isValidPlayerName('   '), false)
  assert.equal(isValidPlayerName(null), false)
  const [saved] = saveScore('  Alice  ', 2, 80, '2026-12-02T00:00:00.000Z')
  assert.deepEqual({ name: saved.name, score: saved.score, accuracy: saved.accuracy, recordedAt: saved.recordedAt }, { name: 'Alice', score: 2, accuracy: 80, recordedAt: '2026-12-02T00:00:00.000Z' })
  assert.ok(saved.id)
  assert.deepEqual(saveScore(' ', 4).map(({ name, score }) => ({ name, score })), [{ name: 'Alice', score: 2 }])
  assert.deepEqual(saveScore('Bob', Infinity).map(({ name, score }) => ({ name, score })), [{ name: 'Alice', score: 2 }])
})

test('handles malformed data and filters invalid stored entries', () => {
  useStorage(storage('{'))
  assert.deepEqual(loadLeaderboard(), [])
  useStorage(storage('{}'))
  assert.deepEqual(loadLeaderboard(), [])
  useStorage(storage(JSON.stringify([null, {}, { name: ' ', score: 8 }, { name: ' A ', score: 1 }, { name: 'B', score: '2' }])))
  assert.deepEqual(loadLeaderboard().map(({ name, score }) => ({ name, score })), [{ name: 'A', score: 1 }])
})

test('sorts equal scores by average time, then recorded time, preserving ties and placing legacy entries last', () => {
  useStorage(storage(JSON.stringify([
    { name: 'Legacy', score: 200, recordedAt: '2024-01-01T00:00:00.000Z' },
    { name: 'Slow', score: 200, averageTime: 4, recordedAt: '2024-01-01T00:00:00.000Z' },
    { name: 'Later', score: 200, averageTime: 3.48, recordedAt: '2026-02-01T00:00:00.000Z' },
    { name: 'Fast', score: 200, averageTime: 3.48, recordedAt: '2025-01-01T00:00:00.000Z' },
    { name: 'Same timestamp', score: 200, averageTime: 3.48, recordedAt: '2025-01-01T00:00:00.000Z' },
  ])))

  assert.deepEqual(loadLeaderboard().map(({ name }) => name), ['Fast', 'Same timestamp', 'Later', 'Slow', 'Legacy'])
})

test('preserves insertion order between entries without a recorded timestamp', () => {
  useStorage(storage(JSON.stringify([
    { name: 'No timestamp first', score: 100, averageTime: 3.48 },
    { name: 'Recorded', score: 100, averageTime: 3.48, recordedAt: '2025-01-01T00:00:00.000Z' },
    { name: 'No timestamp second', score: 100, averageTime: 3.48 },
  ])))

  assert.deepEqual(loadLeaderboard().map(({ name }) => name), ['Recorded', 'No timestamp first', 'No timestamp second'])
})

test('stores average time rounded to two decimals and formats missing values', () => {
  useStorage(storage())
  const [saved] = saveScore('Fast Player', 125, 80, 3.478, '2026-12-02T00:00:00.000Z')

  assert.equal(saved.averageTime, 3.48)
  assert.equal(JSON.parse(globalThis.localStorage.getItem(LEADERBOARD_STORAGE_KEY))[0].averageTime, 3.48)
  assert.equal(formatAverageTime(saved.averageTime), '3.48s')
  assert.equal(formatAverageTime(undefined), '—')
})

test('handles inaccessible storage and failed writes', () => {
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('denied') } })
  assert.deepEqual(loadLeaderboard(), [])
  assert.deepEqual(saveScore('A', 1).map(({ name, score }) => ({ name, score })), [{ name: 'A', score: 1 }])
  useStorage({ getItem: () => null, setItem: () => { throw new Error('quota') } })
  assert.deepEqual(saveScore('A', 1).map(({ name, score }) => ({ name, score })), [{ name: 'A', score: 1 }])
})

test('broadcast and storage updates refresh subscribers, and reset clears saved scores', () => {
  const channels = []
  globalThis.BroadcastChannel = class {
    constructor(name) { this.name = name; channels.push(this) }
    postMessage(message) { this.message = message }
    close() { this.closed = true }
  }
  const stored = storage()
  useStorage(stored)
  const listeners = new Map()
  const target = {
    addEventListener(type, listener) { listeners.set(type, listener) },
    removeEventListener(type, listener) { if (listeners.get(type) === listener) listeners.delete(type) },
  }
  const updates = []
  const unsubscribe = subscribeToLeaderboard(entries => updates.push(entries), target)
  const channel = channels[0]
  assert.equal(channel.name, LEADERBOARD_CHANNEL_NAME)

  saveScore('Booth Player', 125, 80, 3.48, '2026-12-02T00:00:00.000Z')
  assert.deepEqual(channels[1].message, { type: 'updated' })
  channel.onmessage()
  assert.equal(updates[0][0].name, 'Booth Player')
  assert.equal(updates[0][0].averageTime, 3.48)
  listeners.get('storage')({ key: LEADERBOARD_STORAGE_KEY })
  assert.equal(updates.length, 2)
  assert.equal(updates[1][0].averageTime, 3.48)

  assert.equal(clearLeaderboard(), true)
  channel.onmessage()
  assert.deepEqual(updates.at(-1), [])
  unsubscribe()
  assert.equal(channel.closed, true)
  assert.equal(listeners.size, 0)
})
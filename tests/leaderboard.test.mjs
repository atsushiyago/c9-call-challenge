import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { LEADERBOARD_STORAGE_KEY, isValidPlayerName, loadLeaderboard, saveScore } from '../src/leaderboard.ts'

const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')

function storage(initial = null) {
  let value = initial
  return {
    getItem: key => key === LEADERBOARD_STORAGE_KEY ? value : null,
    setItem: (key, next) => { if (key === LEADERBOARD_STORAGE_KEY) value = next },
  }
}

function useStorage(value) {
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value })
}

afterEach(() => {
  if (originalStorage) Object.defineProperty(globalThis, 'localStorage', originalStorage)
  else delete globalThis.localStorage
})

test('sorts scores, keeps existing ties first, limits to five and persists', () => {
  useStorage(storage())
  for (const [name, score] of [['A', 1], ['B', 5], ['C', 3], ['D', 5], ['E', 2], ['F', 4], ['G', 5]]) {
    saveScore(name, score)
  }
  assert.deepEqual(loadLeaderboard(), [
    { name: 'B', score: 5 }, { name: 'D', score: 5 }, { name: 'G', score: 5 },
    { name: 'F', score: 4 }, { name: 'C', score: 3 },
  ])
})

test('validates names and scores and trims valid names', () => {
  useStorage(storage())
  assert.equal(isValidPlayerName('   '), false)
  assert.equal(isValidPlayerName(null), false)
  assert.deepEqual(saveScore('  Alice  ', 2), [{ name: 'Alice', score: 2 }])
  assert.deepEqual(saveScore(' ', 4), [{ name: 'Alice', score: 2 }])
  assert.deepEqual(saveScore('Bob', Infinity), [{ name: 'Alice', score: 2 }])
})

test('handles malformed data and filters invalid stored entries', () => {
  useStorage(storage('{'))
  assert.deepEqual(loadLeaderboard(), [])
  useStorage(storage('{}'))
  assert.deepEqual(loadLeaderboard(), [])
  useStorage(storage(JSON.stringify([null, {}, { name: ' ', score: 8 }, { name: ' A ', score: 1 }, { name: 'B', score: '2' }])))
  assert.deepEqual(loadLeaderboard(), [{ name: 'A', score: 1 }])
})

test('handles inaccessible storage and failed writes', () => {
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('denied') } })
  assert.deepEqual(loadLeaderboard(), [])
  assert.deepEqual(saveScore('A', 1), [{ name: 'A', score: 1 }])
  useStorage({ getItem: () => null, setItem: () => { throw new Error('quota') } })
  assert.deepEqual(saveScore('A', 1), [{ name: 'A', score: 1 }])
})
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getResultTier, summarizeRatings } from '../src/resultPresentation.ts'

test('summarizes all four ratings without treating timeouts as a tier', () => {
  assert.deepEqual(summarizeRatings(['optimal', 'viable', 'risky', 'blunder', null]), {
    counts: { optimal: 1, viable: 1, risky: 1, blunder: 1 },
    baseScorePercent: 37,
  })
})

test('result title tier reflects evaluation quality, including low accuracy runs', () => {
  assert.equal(getResultTier(summarizeRatings(['optimal', 'optimal', 'optimal', 'viable', 'viable']).baseScorePercent), 'clutch')
  assert.equal(getResultTier(summarizeRatings(['optimal', 'viable', 'risky', 'blunder', null]).baseScorePercent), 'tough')
  assert.equal(getResultTier(summarizeRatings(['optimal', 'viable', 'viable', 'viable', 'blunder']).baseScorePercent), 'solid')
  assert.equal(getResultTier(0), 'tough')
})
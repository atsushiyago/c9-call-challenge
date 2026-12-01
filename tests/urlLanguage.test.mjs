import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createLanguageHashUrl, createLanguageUrl, createLeaderboardUrl, getAppStateFromUrl, getLanguageFromUrl, getViewFromUrl, subscribeToUrlLanguageChanges, subscribeToUrlStateChanges } from '../src/urlLanguage.ts'

test('URL language is selected from a case-insensitive hash or lang query', () => {
  assert.equal(getLanguageFromUrl('https://example.test/challenge#jp'), 'jp')
  assert.equal(getLanguageFromUrl('https://example.test/challenge#JP'), 'jp')
  assert.equal(getLanguageFromUrl('https://example.test/challenge?lang=jp'), 'jp')
  assert.equal(getLanguageFromUrl('https://example.test/challenge?lang=JP'), 'jp')
  assert.equal(getLanguageFromUrl('https://example.test/challenge?LANG=JP'), 'jp')
  assert.equal(getLanguageFromUrl('https://example.test/challenge#en'), 'en')
  assert.equal(getLanguageFromUrl('https://example.test/challenge?lang=en'), 'en')
  assert.equal(getLanguageFromUrl('https://example.test/challenge'), 'en')
})

test('valid hash takes precedence and invalid parameters fall back to English', () => {
  assert.equal(getLanguageFromUrl('https://example.test/challenge?lang=jp#EN'), 'en')
  assert.equal(getLanguageFromUrl('https://example.test/challenge?lang=JP#other'), 'jp')
  assert.equal(getLanguageFromUrl('https://example.test/challenge?lang=fr#other'), 'en')
})

test('language hash URL preserves the current path and query without a page reload', () => {
  assert.equal(createLanguageHashUrl('https://example.test/challenge?mode=demo#old', 'jp'), '/challenge?mode=demo#jp')
  assert.equal(createLanguageHashUrl('https://example.test/challenge?lang=jp#jp', 'en'), '/challenge?lang=jp#en')
})

test('leaderboard view is selected case-insensitively and coexists with either language', () => {
  assert.equal(getViewFromUrl('https://example.test/challenge#leaderboard'), 'leaderboard')
  assert.equal(getViewFromUrl('https://example.test/challenge#LEADERBOARD'), 'leaderboard')
  assert.equal(getViewFromUrl('https://example.test/challenge?view=LEADERBOARD'), 'leaderboard')
  assert.equal(getViewFromUrl('https://example.test/challenge?VIEW=LEADERBOARD'), 'leaderboard')
  assert.deepEqual(getAppStateFromUrl('https://example.test/challenge?lang=jp#leaderboard'), { language: 'jp', view: 'leaderboard' })
  assert.deepEqual(getAppStateFromUrl('https://example.test/challenge?LANG=JP&VIEW=LEADERBOARD'), { language: 'jp', view: 'leaderboard' })
  assert.deepEqual(getAppStateFromUrl('https://example.test/challenge?lang=en&view=leaderboard'), { language: 'en', view: 'leaderboard' })
  assert.equal(createLeaderboardUrl('https://example.test/challenge?event=booth#jp', 'jp'), '/challenge?event=booth&lang=jp#leaderboard')
  assert.equal(createLanguageUrl('https://example.test/challenge?lang=en#leaderboard', 'jp'), '/challenge?lang=jp#leaderboard')
  assert.equal(createLanguageUrl('https://example.test/challenge?view=leaderboard#jp', 'en'), '/challenge?view=leaderboard#en')
})

test('hash changes and browser history navigation update language until unsubscribed', () => {
  const listeners = new Map()
  const target = {
    location: { href: 'https://example.test/challenge' },
    addEventListener(type, listener) {
      listeners.set(type, listener)
    },
    removeEventListener(type, listener) {
      if (listeners.get(type) === listener) listeners.delete(type)
    },
  }
  const languages = []
  const unsubscribe = subscribeToUrlLanguageChanges(target, language => languages.push(language))

  target.location.href = 'https://example.test/challenge#jp'
  listeners.get('hashchange')()
  target.location.href = 'https://example.test/challenge#en'
  listeners.get('popstate')()
  assert.deepEqual(languages, ['jp', 'en'])

  unsubscribe()
  assert.equal(listeners.size, 0)
})

test('URL state changes report language and view together', () => {
  const listeners = new Map()
  const target = {
    location: { href: 'https://example.test/challenge' },
    addEventListener(type, listener) { listeners.set(type, listener) },
    removeEventListener(type, listener) { if (listeners.get(type) === listener) listeners.delete(type) },
  }
  const states = []
  const unsubscribe = subscribeToUrlStateChanges(target, state => states.push(state))
  target.location.href = 'https://example.test/challenge?lang=jp#leaderboard'
  listeners.get('hashchange')()
  assert.deepEqual(states, [{ language: 'jp', view: 'leaderboard' }])
  unsubscribe()
  assert.equal(listeners.size, 0)
})
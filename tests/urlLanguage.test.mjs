import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createLanguageHashUrl, getLanguageFromUrl, subscribeToUrlLanguageChanges } from '../src/urlLanguage.ts'

test('URL language is selected from a case-insensitive hash or lang query', () => {
  assert.equal(getLanguageFromUrl('https://example.test/challenge#jp'), 'jp')
  assert.equal(getLanguageFromUrl('https://example.test/challenge#JP'), 'jp')
  assert.equal(getLanguageFromUrl('https://example.test/challenge?lang=jp'), 'jp')
  assert.equal(getLanguageFromUrl('https://example.test/challenge?lang=JP'), 'jp')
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
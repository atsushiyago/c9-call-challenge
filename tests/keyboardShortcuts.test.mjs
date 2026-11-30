import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getKeyboardAction } from '../src/keyboardShortcuts.ts'

const input = overrides => ({ key: '', code: '', screen: 'play', hasAnswered: false, ...overrides })

test('Digit and Numpad keys answer each choice, including during observation and IME input', () => {
  for (let choice = 0; choice < 4; choice += 1) {
    const digit = String(choice + 1)
    assert.deepEqual(getKeyboardAction(input({ key: digit, code: `Digit${digit}` })), { type: 'answer', choice })
    assert.deepEqual(getKeyboardAction(input({ key: digit, code: `Numpad${digit}` })), { type: 'answer', choice })
  }
  assert.deepEqual(getKeyboardAction(input({ key: '4', code: '' })), { type: 'answer', choice: 3 })
  assert.deepEqual(getKeyboardAction(input({ key: 'あ', code: 'Digit2' })), { type: 'answer', choice: 1 })
})

test('R replays and Enter or Space advances only after an answer', () => {
  assert.deepEqual(getKeyboardAction(input({ key: 'r', code: 'KeyR' })), { type: 'replay' })
  assert.deepEqual(getKeyboardAction(input({ key: 'R', code: 'KeyR' })), { type: 'replay' })
  assert.deepEqual(getKeyboardAction(input({ key: 'r', code: '' })), { type: 'replay' })
  assert.equal(getKeyboardAction(input({ key: 'Enter', code: 'Enter' })), null)
  assert.deepEqual(getKeyboardAction(input({ key: 'Enter', code: 'Enter', hasAnswered: true })), { type: 'next' })
  assert.deepEqual(getKeyboardAction(input({ key: ' ', code: 'Space', hasAnswered: true })), { type: 'next' })
  assert.deepEqual(getKeyboardAction(input({ key: ' ', code: '', hasAnswered: true })), { type: 'next' })
})

test('shortcuts are ignored in name fields, outside play, or with modifiers and repeats', () => {
  assert.equal(getKeyboardAction(input({ key: '1', code: 'Digit1', targetTagName: 'INPUT' })), null)
  assert.equal(getKeyboardAction(input({ key: 'r', code: 'KeyR', targetTagName: 'textarea' })), null)
  assert.equal(getKeyboardAction(input({ key: 'Enter', code: 'Enter', hasAnswered: true, screen: 'results' })), null)
  assert.equal(getKeyboardAction(input({ key: '2', code: 'Digit2', ctrlKey: true })), null)
  assert.equal(getKeyboardAction(input({ key: 'r', code: 'KeyR', repeat: true })), null)
})
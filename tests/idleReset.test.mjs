import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createIdleResetController } from '../src/idleReset.ts'

function fakeTarget() {
  const listeners = new Map()
  const intervals = new Map()
  let nextId = 1
  return {
    listeners,
    intervals,
    addEventListener(type, listener) {
      if (!listeners.has(type)) listeners.set(type, new Set())
      listeners.get(type).add(listener)
    },
    removeEventListener(type, listener) { listeners.get(type)?.delete(listener) },
    setInterval(callback) { const id = nextId++; intervals.set(id, callback); return id },
    clearInterval(id) { intervals.delete(id) },
    dispatch(type) { for (const listener of listeners.get(type) ?? []) listener() },
    tick() { for (const callback of [...intervals.values()]) callback() },
  }
}

test('idle reset extends on user activity and expires after the full quiet window', () => {
  const target = fakeTarget()
  let now = 0
  let expired = 0
  const remaining = []
  const controller = createIdleResetController(target, 30_000, () => expired++, value => remaining.push(value), () => now)
  assert.equal(remaining[0], 30)
  now = 20_000
  target.dispatch('mousemove')
  assert.equal(remaining.at(-1), 30)
  now = 49_000
  target.tick()
  assert.equal(remaining.at(-1), 1)
  assert.equal(expired, 0)
  now = 50_000
  target.tick()
  assert.equal(expired, 1)
  assert.equal(target.listeners.get('keydown').size, 0)
  assert.equal(target.intervals.size, 0)
  controller.stop()
})

test('idle reset can be disabled, re-enabled with a fresh window, and stopped cleanly', () => {
  const target = fakeTarget()
  let now = 0
  let expired = 0
  const remaining = []
  const controller = createIdleResetController(target, 30_000, () => expired++, value => remaining.push(value), () => now)
  controller.setEnabled(false)
  now = 60_000
  target.dispatch('click')
  target.tick()
  assert.equal(expired, 0)
  assert.equal(remaining.at(-1), null)
  controller.setEnabled(true)
  assert.equal(remaining.at(-1), 30)
  now = 89_999
  target.tick()
  assert.equal(expired, 0)
  controller.stop()
  assert.equal(target.intervals.size, 0)
  for (const listeners of target.listeners.values()) assert.equal(listeners.size, 0)
})
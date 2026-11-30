import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createCountdownStartGate } from '../src/countdownCue.ts'

test('all audio cues peak at 0.5 and countdown start is a longer single tone', async () => {
  const gains = []
  const stops = []
  const frequencies = []
  const starts = []
  const ramps = []
  let contexts = 0
  class MockAudioContext {
    constructor() {
      contexts++
      this.currentTime = 0
      this.state = 'running'
      this.destination = {}
    }
    createOscillator() {
      return {
        frequency: {
          setValueAtTime(value, time) { frequencies.push({ value, time }) },
          exponentialRampToValueAtTime() {},
        },
        connect(node) { return node },
        start(time) { starts.push(time) },
        stop(time) { stops.push(time) },
      }
    }
    createGain() {
      return {
        gain: {
          setValueAtTime() {},
          exponentialRampToValueAtTime(value, time) {
            gains.push(value)
            ramps.push({ value, time })
          },
        },
        connect() { return {} },
      }
    }
  }
  globalThis.AudioContext = MockAudioContext
  const { playCue } = await import('../src/audio.ts')

  for (const [cue, noteCount] of [['footstep', 1], ['tick', 1], ['countdownStart', 1], ['correct', 2], ['incorrect', 2], ['timeout', 2]]) {
    gains.length = 0
    stops.length = 0
    frequencies.length = 0
    starts.length = 0
    ramps.length = 0
    playCue(cue, false)
    assert.deepEqual(gains.filter(value => value > 0.0001), Array(noteCount).fill(0.5), `${cue} peak gain`)
    const duration = cue === 'countdownStart' ? 0.45 : cue === 'timeout' ? 0.38 : 0.14
    const spacing = cue === 'timeout' ? 0.16 : 0.12
    assert.ok(stops.every((time, index) => Math.abs(time - duration - 0.01 - index * spacing) < 1e-10), `${cue} duration`)
    if (cue === 'timeout') {
      assert.deepEqual(frequencies.map(({ value }) => value), [240, 160], 'timeout pitches')
      assert.deepEqual(starts, [0, 0.16], 'timeout note spacing')
      assert.deepEqual(ramps.filter(({ value }) => value === 0.0001).map(({ time }) => time), [0.38, 0.54], 'timeout fade ends')
      assert.ok(stops.every((time, index) => time > ramps.filter(({ value }) => value === 0.0001)[index].time), 'stop after fade')
    }
  }

  gains.length = 0
  const createdBeforeMute = contexts
  playCue('countdownStart', true)
  assert.equal(contexts, createdBeforeMute)
  assert.deepEqual(gains, [])
})

test('countdown-start gate fires once at observation end and suppresses answered rounds', () => {
  const gate = createCountdownStartGate(3000)
  assert.equal(gate(2999, false), false)
  assert.equal(gate(3000, false), true)
  assert.equal(gate(3050, false), false)

  const answeredGate = createCountdownStartGate(3000)
  assert.equal(answeredGate(3500, true), false)
  assert.equal(answeredGate(4000, false), false)
})
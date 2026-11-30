import assert from 'node:assert/strict'
import { test } from 'node:test'
import { MAP_INNER_LEFT, MAP_INNER_RIGHT, isPlayableMapPosition, mapPosition, mapSvgPosition, markerPosition } from '../src/mapCoordinates.ts'

test('normalized match coordinates map west-to-east and fit the Fracture H-shaped walkable lanes', () => {
  const west = mapPosition({ x: 0.5, y: 0 })
  const center = mapPosition({ x: 0.5, y: 0.5 })
  const east = mapPosition({ x: 0.5, y: 1 })
  assert.equal(west.x, MAP_INNER_LEFT)
  assert.equal(center.x, (MAP_INNER_LEFT + MAP_INNER_RIGHT) / 2)
  assert.equal(east.x, MAP_INNER_RIGHT)
  assert.ok(west.x < center.x && center.x < east.x)
  assert.deepEqual(mapSvgPosition({ x: 0.5, y: 0.5 }), center)
  assert.deepEqual(mapPosition({ x: -1, y: 2 }), { x: MAP_INNER_RIGHT, y: 90 })
  assert.ok(isPlayableMapPosition(west))
  assert.ok(isPlayableMapPosition(center))
  assert.ok(isPlayableMapPosition(east))
  assert.equal(isPlayableMapPosition({ x: 350, y: 120 }), false)
})

test('one observation stays still and never receives synthetic motion', () => {
  const waypoints = [{ t: 1.5, x: 0.5, y: 0.5 }]
  const original = structuredClone(waypoints)
  assert.deepEqual(markerPosition(waypoints, 1.5), { ...mapPosition(waypoints[0]), angle: 0 })
  assert.deepEqual(markerPosition(waypoints, 0), markerPosition(waypoints, 3))
  assert.deepEqual(waypoints, original)
})

test('multi-point paths interpolate observed waypoints and orient the vision cone with movement', () => {
  assert.equal(markerPosition([], 1), null)
  const waypoints = [{ t: 0, x: 0.25, y: 0.2 }, { t: 1.5, x: 0.5, y: 0.5 }, { t: 3, x: 0.75, y: 0.8 }]
  const original = structuredClone(waypoints)
  const pose = markerPosition(waypoints, 1.5)
  assert.deepEqual({ x: pose.x, y: pose.y }, mapPosition(waypoints[1]))
  assert.ok(pose.angle > 0)
  assert.deepEqual(markerPosition(waypoints, -1), { ...mapPosition(waypoints[0]), angle: markerPosition(waypoints, 0).angle })
  assert.ok(isPlayableMapPosition(pose))
  assert.deepEqual(waypoints, original)
})
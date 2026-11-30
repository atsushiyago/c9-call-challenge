import type { Waypoint } from './data/scenarios'
import { interpolateWaypoints } from './gameLogic.ts'

export const MAP_WIDTH = 700
export const MAP_HEIGHT = 460
export const MAP_INNER_LEFT = 90
export const MAP_INNER_RIGHT = 610

type Position = { x: number; y: number }
export type MarkerPose = Position & { angle: number }
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

function landBoundsAt(x: number) {
  if (x < 190 || x > 510) return { top: 90, bottom: 370 }
  if (x < 250) {
    const progress = (x - 190) / 60
    return { top: 90 + progress * 75, bottom: 370 - progress * 75 }
  }
  if (x <= 450) return { top: 165, bottom: 295 }
  const progress = (x - 450) / 60
  return { top: 165 - progress * 75, bottom: 295 + progress * 75 }
}

export function mapPosition(position: Position): Position {
  const x = MAP_INNER_LEFT + clamp(position.y, 0, 1) * (MAP_INNER_RIGHT - MAP_INNER_LEFT)
  const { top, bottom } = landBoundsAt(x)
  return {
    x,
    y: top + clamp(position.x, 0, 1) * (bottom - top),
  }
}

export function mapSvgPosition(position: Position): Position {
  return mapPosition(position)
}

export function isPlayableMapPosition(position: Position): boolean {
  if (position.x < MAP_INNER_LEFT || position.x > MAP_INNER_RIGHT) return false
  const { top, bottom } = landBoundsAt(position.x)
  return position.y >= top && position.y <= bottom
}

export function markerPosition(waypoints: readonly Waypoint[], elapsed: number): MarkerPose | null {
  const position = interpolateWaypoints(waypoints, elapsed)
  if (!position) return null
  const sorted = [...waypoints].sort((a, b) => a.t - b.t)
  const time = clamp(elapsed, sorted[0].t, sorted[sorted.length - 1].t)
  const before = mapPosition(interpolateWaypoints(waypoints, Math.max(sorted[0].t, time - 0.08)) ?? position)
  const after = mapPosition(interpolateWaypoints(waypoints, Math.min(sorted[sorted.length - 1].t, time + 0.08)) ?? position)
  const mapped = mapPosition(position)
  const angle = Math.atan2(after.y - before.y, after.x - before.x) * 180 / Math.PI
  return { ...mapped, angle }
}
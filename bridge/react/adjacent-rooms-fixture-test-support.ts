// Test-only support for the suites of the adjacent rooms harness scenes.
import type { Point, RoomSceneNode, SceneGraph } from '../../core'

function averageX(polygon: readonly Point[]): number {
  return polygon.reduce((sum, point) => sum + point.x, 0) / polygon.length
}

/** The two rooms of an adjacent rooms scene, the left one first. */
export function roomsFromLeft(graph: SceneGraph): [RoomSceneNode, RoomSceneNode] {
  const [left, right, ...others] = [...graph.rooms].sort(
    (a, b) => averageX(a.clearPolygon) - averageX(b.clearPolygon),
  )
  if (left === undefined || right === undefined || others.length > 0) {
    throw new Error(`expected a left and a right room, found ${graph.rooms.length} rooms`)
  }
  return [left, right]
}

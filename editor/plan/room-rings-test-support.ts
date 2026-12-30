import { deriveSceneGraph } from '../../core'
import type { Chimney, Point, RoomSceneNode } from '../../core'
import {
  GROUND,
  floorWithWalls,
  projectOf,
  rectangleWalls,
  roomAt,
} from '../../core/scene/room-cut-test-support'
import { DEFAULT_PLAN_SCALE, worldToScreen } from './viewport'

export const VIEWPORT = { scale: DEFAULT_PLAN_SCALE, offset: { x: 0, y: 0 } }

export function roomOf(
  walls: ReturnType<typeof rectangleWalls>,
  stacks: Chimney[],
  inside: Point,
): RoomSceneNode {
  const project = projectOf([floorWithWalls(GROUND, 0, walls)], stacks)
  return roomAt(deriveSceneGraph(project), GROUND, inside)
}

export function onScreen(rings: readonly (readonly Point[])[]): [number, number][][] {
  return rings.map((ring) =>
    ring.map((point) => {
      const { x, y } = worldToScreen(point, VIEWPORT)
      return [x, y]
    }),
  )
}

/** The rings of the floor that is left: each piece's outline, then its holes, as the cut gives them. */
export function ringsOfCut(room: RoomSceneNode): [number, number][][] {
  return onScreen(room.cut!.plan.flatMap(({ outline, holes }) => [outline, ...holes]))
}

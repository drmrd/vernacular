import { describe, expect, it } from 'vitest'

import { createWall, deriveSceneGraph, rotatePoint } from '../../core'
import type { Point, RoomSceneNode } from '../../core'
import {
  GROUND,
  STACK_SIZE_MM,
  WALL_THICKNESS_MM,
  WIDE_ROOM,
  floorWithWalls,
  projectOf,
  roomAt,
  stackAt,
} from '../../core/scene/room-cut-test-support'
import { pickScene } from './pick-scene'
import { roomWith } from './room-cut-test-support'
import { slabSideFaces, type SideFace } from './room-side-face-test-support'
import {
  IN_THE_SLAB_MM,
  bandPickOf,
  deep,
  floorPickOf,
  level,
  sceneOf,
} from './room-slab-band-test-support'

// Which side faces of a cut slab lie along the outline of the room, and which the cut added.

const ORIGIN = { x: 0, y: 0 }
const TURN_RADIANS = 0.3
// A room with a canted bay on the side opposite its front wall, before it is turned.
const BAY_ROOM: readonly Point[] = [
  ORIGIN,
  { x: 6000, y: 0 },
  { x: 6000, y: 4000 },
  { x: 4500, y: 4000 },
  { x: 3900, y: 4600 },
  { x: 2100, y: 4600 },
  { x: 1500, y: 4000 },
  { x: 0, y: 4000 },
]
const FRONT_STACK = { x: 3000, y: 0 }
const PROBE = { x: 500, y: 500 }
const OUTSIDE_THE_FACE_MM = 50
const STACK_REACH_MM = STACK_SIZE_MM / 2 + 1
// Seven sides without the stack, and the two stretches of the front wall beside it.
const OUTLINE_FACES = 9
const NOTCH_FACES = 3
const INSIDE_THE_OUTLINE_MM = 5
const BESIDE_THE_NOTCH_X = 1000
const OUTSIDE_MM = 2000
const PLACES = 0

const turned = (point: Point): Point => rotatePoint(point, ORIGIN, TURN_RADIANS)

function turnedBayRoom(): RoomSceneNode {
  const walls = BAY_ROOM.map((corner, index) =>
    createWall(turned(corner), turned(BAY_ROOM[(index + 1) % BAY_ROOM.length]!), {
      id: `bay-${index}`,
      thickness: WALL_THICKNESS_MM,
    }),
  )
  const stack = { ...stackAt(turned(FRONT_STACK)), rotation: TURN_RADIANS }
  const project = projectOf([floorWithWalls(GROUND, 0, walls)], [stack])
  return roomAt(deriveSceneGraph(project), GROUND, turned(PROBE))
}

const middleOf = ({ start, end }: SideFace): Point => ({
  x: (start.x + end.x) / 2,
  y: (start.y + end.y) / 2,
})

/** Whether the face is one of the walls of the notch that the turned stack cuts. */
function liningTheNotch(face: SideFace): boolean {
  const { x, y } = rotatePoint(middleOf(face), ORIGIN, -TURN_RADIANS)
  return Math.abs(x - FRONT_STACK.x) < STACK_REACH_MM && Math.abs(y) < STACK_REACH_MM
}

/** A level ray that meets the face from just off the side it points to. */
function onto(face: SideFace) {
  const to = middleOf(face)
  const from = {
    x: to.x + face.winding.x * OUTSIDE_THE_FACE_MM,
    y: to.y + face.winding.y * OUTSIDE_THE_FACE_MM,
  }
  return level({ from, to }, IN_THE_SLAB_MM)
}

describe('the band of a turned room with a canted bay and a stack across its front', () => {
  const room = deep(turnedBayRoom())

  it('takes in every side face along the outline, so none of them paints the floor', () => {
    const root = sceneOf(room)
    const outline = slabSideFaces(room).filter((face) => !liningTheNotch(face))

    expect(outline).toHaveLength(OUTLINE_FACES)
    for (const face of outline) {
      const { x, y } = middleOf(face)
      expect(pickScene(onto(face), root), `at ${x}, ${y}`).toEqual(bandPickOf(room))
    }
  })

  it('leaves the walls of the notch with the floor', () => {
    const root = sceneOf(room)
    const notch = slabSideFaces(room).filter(liningTheNotch)

    expect(notch).toHaveLength(NOTCH_FACES)
    for (const face of notch) {
      const { x, y } = middleOf(face)
      expect(pickScene(onto(face), root), `at ${x}, ${y}`).toEqual(floorPickOf(room))
    }
  })
})

describe('a cut face a few millimeters inside the outline of a slab', () => {
  const plain = roomWith(WIDE_ROOM, [])
  const outline = plain.outerPolygon ?? plain.clearPolygon
  const faceY = Math.min(...outline.map((point) => point.y)) + INSIDE_THE_OUTLINE_MM
  const stack = stackAt({ x: FRONT_STACK.x, y: faceY - STACK_SIZE_MM / 2 })
  const grazed = deep(roomWith(WIDE_ROOM, [stack]))
  const from = (x: number) => ({ from: { x, y: -OUTSIDE_MM }, to: { x, y: 0 } })

  it('stays with the floor, while the outline beside it is band', () => {
    const root = sceneOf(grazed)
    const ray = level(from(FRONT_STACK.x), IN_THE_SLAB_MM)

    const [hit] = ray.intersectObject(root, true)

    expect(0 - hit!.point.z).toBeCloseTo(faceY, PLACES)
    expect(pickScene(ray, root)).toEqual(floorPickOf(grazed))
    expect(pickScene(level(from(BESIDE_THE_NOTCH_X), IN_THE_SLAB_MM), root)).toEqual(
      bandPickOf(grazed),
    )
  })
})

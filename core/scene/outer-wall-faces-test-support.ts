import { distance } from '../geometry/point'
import { pointInRegion } from '../geometry/region-difference'
import { splitEdgesAlong, type PlanEdge } from '../geometry/ring-edges'
import { createFloor, createWall } from '../model/factories'
import type { Floor, Point, Project } from '../model/types'
import type { RoomSceneNode, SceneGraph } from './scene-graph'
import {
  UPPER,
  UPPER_ELEVATION_MM,
  WIDE,
  houseWith,
  loop,
  lower,
} from './sides-over-ceiling-test-support'

/** A stretch of a room's outer outline with the wall face that stands behind it. */
export interface OutlineWallFace extends PlanEdge {
  readonly wallId: string
  readonly side: 'left' | 'right'
}

const WALL_THICKNESS_MM = 200
const ROOM_SIDE_MM = 3000
const PARTITION_X = ROOM_SIDE_MM
const EAST_X = 2 * ROOM_SIDE_MM

/** A wall line, 200 thick unless it says otherwise. */
export type UpperLine = readonly [
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  thickness?: number,
]

export const ONE_ROOM: UpperLine[] = loop({ x: 0, y: 0 }, { x: ROOM_SIDE_MM, y: ROOM_SIDE_MM })
/** A west and an east room with one wall, `upper-4`, between them on x = 3000. */
export const TWO_ROOMS: UpperLine[] = [
  ...loop({ x: 0, y: 0 }, { x: EAST_X, y: ROOM_SIDE_MM }),
  [PARTITION_X, 0, PARTITION_X, ROOM_SIDE_MM],
]

/** The upper floor with these walls, named `upper-0` onward in their order. */
export function upperStory(lines: readonly UpperLine[]): Floor {
  const walls = lines.map(([fromX, fromY, toX, toY, thickness = WALL_THICKNESS_MM], index) =>
    createWall({ x: fromX, y: fromY }, { x: toX, y: toY }, { id: `${UPPER}-${index}`, thickness }),
  )
  return createFloor(UPPER, { id: UPPER, elevation: UPPER_ELEVATION_MM, walls })
}

/** An upper floor with these walls over a story of one room. */
export function houseUnder(lines: readonly UpperLine[]): Project {
  return houseWith(lower(WIDE), upperStory(lines))
}

export function upperRoomAt(graph: SceneGraph, point: Point): RoomSceneNode {
  const room = graph.rooms.find(
    ({ floorId, polygon, holes = [] }) =>
      floorId === UPPER && pointInRegion(point, { outline: polygon, holes }),
  )
  if (room === undefined) throw new Error(`expected a room around ${point.x}, ${point.y}`)
  return room
}

export function outerWallFacesOf(room: RoomSceneNode): readonly OutlineWallFace[] {
  const { outerWallFaces } = room as RoomSceneNode & {
    readonly outerWallFaces?: readonly OutlineWallFace[]
  }
  return outerWallFaces ?? []
}

interface Run {
  face: string
  low: Point
  high: Point
}

function byPlace(a: Point, b: Point): number {
  return a.x - b.x || a.y - b.y
}

function runOf(face: string, { from, to }: PlanEdge): Run {
  const whole = ({ x, y }: Point): Point => ({ x: Math.round(x), y: Math.round(y) })
  const [low = from, high = to] = [whole(from), whole(to)].sort(byPlace)
  return { face, low, high }
}

/** Runs of one face that meet end to end become one; runs that lie over each other stay apart. */
function joinedRuns(runs: readonly Run[]): Run[] {
  const sorted = [...runs].sort((a, b) => a.face.localeCompare(b.face) || byPlace(a.low, b.low))
  const joined: Run[] = []
  for (const run of sorted) {
    const last = joined.at(-1)
    if (last?.face === run.face && distance(last.high, run.low) === 0) last.high = run.high
    else joined.push({ ...run })
  }
  return joined
}

/**
 * The wall faces of a room as text in whole millimeters, so that neither the direction of a
 * stretch, the order, nor the places where one straight stretch is cut into pieces count. What
 * lies along a side shared with another room does not count, since no band stands there.
 */
export function faceRuns(room: RoomSceneNode): string[] {
  const runs = outerWallFacesOf(room).flatMap(({ wallId, side, from, to }) =>
    splitEdgesAlong([{ from, to }], room.sharedSides ?? []).apart.map((part) =>
      runOf(`${wallId} ${side}`, part),
    ),
  )
  return joinedRuns(runs).map(
    ({ face, low, high }) => `${face}: ${low.x},${low.y} to ${high.x},${high.y}`,
  )
}

/** The faces of `ONE_ROOM`, whose walls are all drawn with the room on their left. */
export const FACES_OF_ONE_ROOM = [
  'upper-0 right: -100,-100 to 3100,-100',
  'upper-1 right: 3100,-100 to 3100,3100',
  'upper-2 right: -100,3100 to 3100,3100',
  'upper-3 right: -100,-100 to -100,3100',
]

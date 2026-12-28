import { planBoundsOf } from '../../geometry/plan-bounds'
import type { Chimney, Point, Project } from '../../model/types'
import {
  DIVIDER_CENTER,
  DIVIDER_SIZE,
  GROUND,
  NARROW_ROOM,
  WIDE_ROOM,
  WIDE_ROOM_CENTER,
  floorWithWalls,
  projectOf,
  rectangleWalls,
  roomAt,
  stackAt,
  type Size,
} from '../../scene/room-cut-test-support'
import { deriveSceneGraph, type RoomSceneNode } from '../../scene/scene-graph'
import { createSvgView, type SvgView } from './svg-view'

export const MARGIN_MM = 100

const COURT_MIN: Point = { x: 2000, y: 1000 }
const COURT_SIZE: Size = { width: 2000, depth: 2000 }
const COVERING_STACK: Size = { width: 3000, depth: 6000 }

/** One ground floor whose outer walls close a rectangle at the origin, with the given stacks. */
export function roomProjectWith(size: Size, stacks: readonly Chimney[]): Project {
  return projectOf(
    [floorWithWalls(GROUND, 0, rectangleWalls(GROUND, { x: 0, y: 0 }, size))],
    stacks,
  )
}

/** The big room with a stack on its centroid. */
export function centerStackProject(): Project {
  return roomProjectWith(WIDE_ROOM, [stackAt(WIDE_ROOM_CENTER)])
}

/** The narrow room with a stack across its width, which leaves one piece north and one south. */
export function dividedRoomProject(): Project {
  return roomProjectWith(NARROW_ROOM, [stackAt(DIVIDER_CENTER, DIVIDER_SIZE)])
}

/** The big room with a court-sized void in it and a stack in the floor around the void. */
export function voidAndStackProject(): Project {
  const walls = [
    ...rectangleWalls('outer', { x: 0, y: 0 }, WIDE_ROOM),
    ...rectangleWalls('court', COURT_MIN, COURT_SIZE),
  ]
  return projectOf([floorWithWalls(GROUND, 0, walls)], [stackAt({ x: 1000, y: 3000 })])
}

/** The narrow room under a stack that is wider and deeper than the room. */
export function coveredRoomProject(): Project {
  return roomProjectWith(NARROW_ROOM, [stackAt({ x: 557, y: 2000 }, COVERING_STACK)])
}

/** The one room of the project's ground floor that holds `inside`. */
export function groundRoomAt(project: Project, inside: Point): RoomSceneNode {
  return roomAt(deriveSceneGraph(project), GROUND, inside)
}

/** The view an export of the room alone gets: the bounds of its outline with the default margin. */
export function viewOf(room: RoomSceneNode): SvgView {
  return createSvgView(planBoundsOf(room.polygon))
}

/** Every number of the text, in order, so a path can be compared whatever commands it uses. */
function numbersOf(text: string): number[] {
  return (text.match(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi) ?? []).map(Number)
}

/** The points of each ring in the path data, one array per subpath, with whether it is closed. */
export interface PathRing {
  readonly points: readonly Point[]
  readonly closed: boolean
}

export function ringsOfPathData(data: string): PathRing[] {
  return data
    .split(/[Mm]/)
    .slice(1)
    .map((subpath) => {
      const numbers = numbersOf(subpath)
      return {
        points: Array.from({ length: numbers.length / 2 }, (_, index) => ({
          x: numbers[index * 2] ?? Number.NaN,
          y: numbers[index * 2 + 1] ?? Number.NaN,
        })),
        closed: /[Zz]\s*$/.test(subpath.trim()),
      }
    })
}

/** The `d` attribute of the first `<path>` in the markup, or undefined when it has none. */
export function pathDataOf(markup: string): string | undefined {
  return /<path\b[^>]*?\sd="([^"]*)"/.exec(markup)?.[1]
}

/** The rings of the room's cut plan pieces: each outline, then its holes, in SVG space. */
export function projectedPlanRings(room: RoomSceneNode, view: SvgView): Point[][] {
  return (room.cut?.plan ?? []).flatMap(({ outline, holes }) =>
    [outline, ...holes].map((ring) => ring.map((point) => view.project(point))),
  )
}

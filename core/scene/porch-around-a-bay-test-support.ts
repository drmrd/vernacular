import { expect } from 'vitest'
import { HOUSE_FLOOR_ID, houseProject } from '../bay/bay-house-test-support'
import { addPorch } from '../commands/handlers/porch-commands'
import { dispatcherFor } from '../commands/testing/room-record-fixtures'
import { subtractConvexPolygon } from '../geometry/convex-subtract'
import { pointInPolygon, polygonArea } from '../geometry/polygon'
import { distanceToSegment } from '../geometry/segment'
import type { Porch } from '../model/porch'
import type { Floor, Point } from '../model/types'
import { startingPorch } from '../porch/starting-porch'
import { deriveFloorPlanGeometry } from '../topology/floor-plan-geometry'
import { nodesOf } from './nodes-of'
import { porchKind } from './porch-kind'
import type { PorchSceneNode } from './porch-scene-node'
import { createSceneGraphDeriver } from './scene-graph-deriver'

/** The porch of 8000 by 2325 less the 1,117,279 of the sample bay outside the south wall. */
export const AREA_LESS_THE_BAY_MM2 = 17_482_721
const FAR_EDGE_Y_MM = -2400
const GRID_MM = 50
/** A place this near the outline of the room may count on either side of it. */
const ON_THE_OUTLINE_MM = 1
const OVERLAP_WITHIN_MM2 = 1

/** Where a porch against the south wall starts and ends along it, and the y of its house edge. */
export interface PorchSpan {
  west: number
  east: number
  near: number
}

export function porchCorners({ west, east, near }: PorchSpan): Point[] {
  return [
    { x: west, y: near },
    { x: west, y: FAR_EDGE_Y_MM },
    { x: east, y: FAR_EDGE_Y_MM },
    { x: east, y: near },
  ]
}

interface PorchedHouse {
  floor: Floor
  /** A second floor of the house, over `floor`. */
  above?: Floor
  changes?: Partial<Porch>
  span?: PorchSpan
  /** The corners of a porch that is no rectangle; `span` is then not used. */
  corners?: readonly Point[]
}

/** The house with a Victorian porch added by command, and the porch node of one deriver. */
export function porchedHouse({ floor, above, changes = {}, ...shape }: PorchedHouse) {
  const project = houseProject(floor, ...(above === undefined ? [] : [above]))
  const dispatcher = dispatcherFor(project)
  const corners = shape.corners ?? porchCorners(shape.span ?? { west: 0, east: 8000, near: -75 })
  const porch = startingPorch({ id: 'porch', corners, walls: floor.walls, period: 'victorian' })
  dispatcher.dispatch(addPorch(HOUSE_FLOOR_ID, { ...porch, ...changes }))
  const derive = createSceneGraphDeriver()
  const porchNode = (): PorchSceneNode => {
    const [node] = nodesOf(derive(project), porchKind)
    if (node === undefined) throw new Error('no porch node')
    return node
  }
  return { project, dispatcher, porchNode }
}

export function ceilingParts(node: PorchSceneNode) {
  return node.ceiling?.parts ?? []
}

export function deckParts(node: PorchSceneNode) {
  return node.deck?.parts ?? []
}

export function totalArea(parts: readonly (readonly Point[])[]): number {
  return parts.reduce((sum, part) => sum + polygonArea([...part]), 0)
}

function turnAt(part: readonly Point[], index: number): number {
  const corner = part[index]!
  const next = part[(index + 1) % part.length]!
  const after = part[(index + 2) % part.length]!
  return (next.x - corner.x) * (after.y - next.y) - (next.y - corner.y) * (after.x - next.x)
}

export function overlapArea(part: Point[], other: Point[]): number {
  return totalArea([part]) - totalArea(subtractConvexPolygon(part, other))
}

export function expectConvexAndApart(parts: readonly Point[][]): void {
  for (const [index, part] of parts.entries()) {
    expect(part.every((_, corner) => turnAt(part, corner) >= 0)).toBe(true)
    for (const other of parts.slice(index + 1)) {
      expect(overlapArea(part, other)).toBeLessThan(OVERLAP_WITHIN_MM2)
    }
  }
}

/** The multiples of the grid step strictly between `low` and `high`. */
function stepsBetween(low: number, high: number): number[] {
  const first = Math.floor(low / GRID_MM) + 1
  const last = Math.ceil(high / GRID_MM) - 1
  return Array.from({ length: last - first + 1 }, (_, step) => (first + step) * GRID_MM)
}

function isOnOutline(point: Point, outline: readonly Point[]): boolean {
  return outline.some(
    (from, index) =>
      distanceToSegment(point, from, outline[(index + 1) % outline.length]!) <= ON_THE_OUTLINE_MM,
  )
}

function roomOutlineOf(floor: Floor): Point[] {
  const [room] = deriveFloorPlanGeometry(floor).rooms
  if (room === undefined) throw new Error('the house has no room')
  return room.outerPolygon
}

/**
 * Over a grid inside the porch, expects no part to hold a place inside the room, its bays with it,
 * and some part to hold each other place.
 */
export function expectClearOfTheRoom(
  parts: readonly Point[][],
  floor: Floor,
  { west, east, near }: PorchSpan,
): void {
  const room = roomOutlineOf(floor)
  const ys = stepsBetween(FAR_EDGE_Y_MM, near - ON_THE_OUTLINE_MM)
  const places = stepsBetween(west, east)
    .flatMap((x) => ys.map((y) => ({ x, y })))
    .filter((place) => !isOnOutline(place, room))
  const wrong = places.filter(
    (place) => parts.some((part) => pointInPolygon(place, part)) === pointInPolygon(place, room),
  )

  expect({ wrong: wrong.length, first: wrong[0] }).toEqual({ wrong: 0, first: undefined })
}

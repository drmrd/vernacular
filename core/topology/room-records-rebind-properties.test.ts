import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { pointInPolygon } from '../geometry/polygon'
import { createEmptyProject, createFloor } from '../model/factories'
import type { Floor, Point, Project, RoomRecord } from '../model/types'
import { deriveFloorPlanGeometry } from './floor-plan-geometry'
import type { PlanRoom } from './floor-plan-geometry'
import { PROPERTY_RUNS, splitWallAt } from './plan-arbitraries-test-support'
import type { GeneratedPlan } from './plan-arbitraries-test-support'
import { makeWall } from './plan-hard-cases-test-support'
import type { WallStyle } from './plan-hard-cases-test-support'
import { rebindRoomRecords } from './room-records-rebind'

const FLOOR_ID = 'g'
const WIDTH_MM = 12000
const DEPTH_MM = 4000
const MIN_ROOM_WIDTH_MM = 1500
const MAX_PARTITIONS = 3
const WALL_STYLE: WallStyle = { thickness: 150, profile: undefined, swap: false }
const MIN_SPLIT_FRACTION = 0.1
const MAX_SPLIT_FRACTION = 0.9

/** The room widths of a row of rooms, one to four of them, each wide enough to hold a point. */
const roomWidthsArbitrary = fc
  .array(fc.integer({ min: MIN_ROOM_WIDTH_MM, max: WIDTH_MM }), {
    minLength: 1,
    maxLength: MAX_PARTITIONS + 1,
  })
  .map((shares) => {
    const total = shares.reduce((sum, share) => sum + share, 0)
    return shares.map((share) =>
      Math.max(MIN_ROOM_WIDTH_MM, Math.round((share / total) * WIDTH_MM)),
    )
  })

const splitFraction = fc.double({ min: MIN_SPLIT_FRACTION, max: MAX_SPLIT_FRACTION, noNaN: true })

interface RowOfRooms {
  readonly plan: GeneratedPlan
  readonly anchors: readonly Point[]
}

/** A rectangle cut by vertical partitions; the anchors are the centers of the rooms. */
function rowOfRooms(widths: readonly number[]): RowOfRooms {
  const width = widths.reduce((sum, each) => sum + each, 0)
  const corners = [
    { x: 0, y: 0 },
    { x: width, y: 0 },
    { x: width, y: DEPTH_MM },
    { x: 0, y: DEPTH_MM },
  ] as const
  const outline = corners.map((a, k) =>
    makeWall(`outer-${k}`, { a, b: corners[(k + 1) % corners.length]! }, WALL_STYLE),
  )
  const edges = widths
    .slice(0, -1)
    .reduce<number[]>((xs, each) => [...xs, (xs.at(-1) ?? 0) + each], [])
  const partitions = edges.map((x, k) =>
    makeWall(`partition-${k}`, { a: { x, y: 0 }, b: { x, y: DEPTH_MM } }, WALL_STYLE),
  )
  const lefts = [0, ...edges]
  const anchors = widths.map((each, k) => ({ x: lefts[k]! + each / 2, y: DEPTH_MM / 2 }))
  return { plan: { walls: [...outline, ...partitions], label: `${widths.length} rooms` }, anchors }
}

function floorOf(plan: GeneratedPlan): Floor {
  return createFloor(FLOOR_ID, { id: FLOOR_ID, walls: [...plan.walls] })
}

function roomHolding(floor: Floor, anchor: Point): PlanRoom {
  const room = deriveFloorPlanGeometry(floor).rooms.find((each) =>
    pointInPolygon(anchor, each.clearPolygon),
  )
  if (room === undefined) throw new Error(`no room holds ${anchor.x},${anchor.y}`)
  return room
}

function recordsFor(floor: Floor, anchors: readonly Point[]): RoomRecord[] {
  return anchors.map((anchor, k) => ({
    id: `record-${k}`,
    floorId: FLOOR_ID,
    boundary: roomHolding(floor, anchor).faces,
    anchor,
  }))
}

function projectOf(floor: Floor, records: readonly RoomRecord[]): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  return { ...project, floors: [floor], roomRecords: records }
}

function faceKeys(faces: readonly { readonly wallId: string; readonly side?: string }[]): string[] {
  return faces.map((face) => `${face.wallId}:${face.side}`).sort()
}

function reboundRecords(floor: Floor, before: readonly RoomRecord[]): readonly RoomRecord[] {
  return rebindRoomRecords(projectOf(floor, before), [FLOOR_ID]).roomRecords ?? []
}

/** The faces each record binds to, by record id, after the walls of `floor` were rebound. */
function bindingsAfter(floor: Floor, before: readonly RoomRecord[]): Record<string, string[]> {
  const entries = reboundRecords(floor, before).map((record) => [
    record.id,
    faceKeys(record.boundary),
  ])
  return Object.fromEntries(entries)
}

/** A permutation of `items` that the keys decide, so that a shrunk case reads as a short list. */
function orderedBy<T>(items: readonly T[], keys: readonly number[]): T[] {
  return items
    .map((item, k) => ({ item, k, key: keys[k] ?? 0 }))
    .sort((x, y) => x.key - y.key || x.k - y.k)
    .map(({ item }) => item)
}

describe('room records across a wall split and a wall reorder', () => {
  it('keeps every record on the room that holds its anchor when any one wall is split', () => {
    fc.assert(
      fc.property(roomWidthsArbitrary, fc.nat(), splitFraction, (widths, pick, fraction) => {
        const { plan, anchors } = rowOfRooms(widths)
        const before = recordsFor(floorOf(plan), anchors)
        expect(deriveFloorPlanGeometry(floorOf(plan)).rooms).toHaveLength(widths.length)
        const split = floorOf(splitWallAt(plan, pick % plan.walls.length, fraction))

        const after = reboundRecords(split, before)

        after.forEach((record, k) => {
          expect(record.id).toBe(before[k]!.id)
          expect(record.anchor).toEqual(anchors[k])
          expect(faceKeys(record.boundary)).toEqual(faceKeys(roomHolding(split, anchors[k]!).faces))
        })
      }),
      { numRuns: PROPERTY_RUNS },
    )
  })

  it('binds each record to the same faces whatever order the walls are listed in', () => {
    fc.assert(
      fc.property(
        roomWidthsArbitrary,
        fc.array(fc.nat(), { minLength: 16, maxLength: 16 }),
        (widths, keys) => {
          const { plan, anchors } = rowOfRooms(widths)
          const before = recordsFor(floorOf(plan), anchors)
          const reordered = floorOf({ ...plan, walls: orderedBy(plan.walls, keys) })

          expect(bindingsAfter(reordered, before)).toEqual(bindingsAfter(floorOf(plan), before))
        },
      ),
      { numRuns: PROPERTY_RUNS },
    )
  })
})

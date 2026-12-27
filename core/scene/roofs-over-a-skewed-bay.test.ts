import { describe, expect, it } from 'vitest'
import {
  HOUSE_FLOOR_ID,
  HOUSE_WALL_THICKNESS_MM,
  houseFloor,
  houseProject,
  houseWalls,
} from '../bay/bay-house-test-support'
import { sampleBoxBay } from '../bay/bay-test-support'
import { SKEWED_BOX } from '../bay/bay-two-depths-face-test-support'
import { setBay } from '../commands/handlers/bay-commands'
import { dispatcherFor } from '../commands/testing/room-record-fixtures'
import type { Bay } from '../model/bay'
import type { Porch } from '../model/porch'
import type { Roof, RoofEdgeKind } from '../model/roof'
import type { Point, Project } from '../model/types'
import { startingPorch } from '../porch/starting-porch'
import { createRoof } from '../roof/create-roof'
import { nodesOf } from './nodes-of'
import { coverFaultOf, roofAreaAbove, roofsOf } from './roof-cover-from-above-test-support'
import { roofKind } from './roof-kind'
import type { RoofSceneNode } from './roof-scene-node'
import { deriveSceneGraph } from './scene-graph'

const OVERHANG_MM = 300
const DEEPER_SIDE_MM = 1000
const BAY_EAST_MM = { from: 3000, to: 5000 }
const NEAR_DIGITS = 1
/** Below the roof of the bay, so that a part of each roof shows. */
const LOW_PORCH_PLATE_MM = 2000

/** The outer corners of the bay as the rooms of the house have them, from west to east. */
function outerCornersOf(project: Project): [Point, Point, Point, Point] {
  const [room] = deriveSceneGraph(project).rooms
  const corners = (room?.outerPolygon ?? []).filter(
    ({ x }) => x > BAY_EAST_MM.from && x < BAY_EAST_MM.to,
  )
  expect(corners).toHaveLength(4)
  return corners as [Point, Point, Point, Point]
}

/** The roof that a user draws on the outer corners of the bay, with its back on the house wall. */
function roofOn(corners: readonly Point[], front: RoofEdgeKind = 'eave'): Roof {
  const kinds: RoofEdgeKind[] = ['eave', front, 'eave', 'abutting']
  const ids = ['west', 'front', 'east', 'wall']
  return createRoof({
    id: 'over-the-bay',
    edges: corners.map((start, index) => ({ id: ids[index]!, start, kind: kinds[index]! })),
    pitch: 0.5,
    overhang: OVERHANG_MM,
    rakeOverhang: OVERHANG_MM,
  })
}

/** A porch on the south wall that reaches past both ends of the bay and past its front. */
function porchAcrossTheBay(): Porch {
  const porch = startingPorch({
    id: 'across-the-bay',
    corners: [
      { x: 1000, y: -2475 },
      { x: 7000, y: -2475 },
      { x: 7000, y: -75 },
      { x: 1000, y: -75 },
    ],
    walls: houseWalls(),
    period: 'victorian',
  })
  return { ...porch, plateHeight: LOW_PORCH_PLATE_MM }
}

function houseWith(bay: Bay, front?: RoofEdgeKind, porches: Porch[] = []): Project {
  const roofs = [roofOn(outerCornersOf(houseProject(houseFloor([bay]))), front)]
  return houseProject(houseFloor([bay], { roofs, porches }))
}

function roofNodeOf(project: Project): RoofSceneNode {
  const [node] = nodesOf(deriveSceneGraph(project), roofKind)
  if (node === undefined) throw new Error('The house has no roof node')
  return node
}

describe('a porch across a skewed bay that has a roof of its own', () => {
  it('is under one cover with the bay, with no gap and no part under two roofs', () => {
    const porch = porchAcrossTheBay()
    const roofs = roofsOf(houseWith(SKEWED_BOX.bay, 'eave', [porch]))
    const { overhang } = porch.roof!
    const covered = {
      west: 1000 - overhang,
      east: 7000 + overhang,
      south: -2475 - overhang,
      north: -75,
    }

    expect(roofs.map(({ planes }) => planes.length > 0)).toEqual([true, true])
    expect(coverFaultOf(roofs, [covered])).toEqual({ missing: 0, twice: 0, outside: 0 })
    const areas = roofs.map((roof) => roofAreaAbove([roof], covered))
    expect(areas[0]! + areas[1]!).toBe(roofAreaAbove(roofs, covered))
  })
})

describe('a roof that stands over a bay when one side of the bay is made deeper', () => {
  it('stays as it was drawn, and the deeper corner stands past its eave', () => {
    const before = houseWith(sampleBoxBay({ side: 'negative', depth: 600 }))
    const roof = roofNodeOf(before)
    const dispatcher = dispatcherFor(before)

    dispatcher.dispatch(setBay(HOUSE_FLOOR_ID, 'bay-1', { endDepth: DEEPER_SIDE_MM }))

    const after = dispatcher.committed()
    expect(after.floors[0]?.roofs).toEqual(before.floors[0]?.roofs)
    expect(roofNodeOf(after)).toEqual(roof)
    const eaveY = Math.min(...roof.planes.flatMap(({ pieces }) => pieces.flat().map(({ y }) => y)))
    const [, westFront, eastFront] = outerCornersOf(after)
    expect(westFront.y).toBeGreaterThan(eaveY)
    expect(eastFront.y).toBeLessThan(eaveY)
  })
})

describe('the gable of a roof over a skewed bay', () => {
  it('stands on the slanted front, with its outside in the plane of the front', () => {
    const project = houseWith(SKEWED_BOX.bay, 'gable')
    const [, westFront, eastFront] = outerCornersOf(project)
    const slope = (eastFront.y - westFront.y) / (eastFront.x - westFront.x)

    const { gableWalls } = roofNodeOf(project)

    expect(gableWalls).toHaveLength(1)
    const [gable] = gableWalls
    const outFromTheFront = ({ x, y }: Point) => westFront.y + slope * (x - westFront.x) - y
    expect([gable!.from, gable!.to].map(outFromTheFront)).toEqual([
      expect.closeTo(0, NEAR_DIGITS),
      expect.closeTo(0, NEAR_DIGITS),
    ])
    const strip = Math.hypot(1, slope) * HOUSE_WALL_THICKNESS_MM
    const corners = gable!.parts.flatMap((part) => part.corners.map(({ point }) => point))
    const distances = corners.map(outFromTheFront)
    const onTheOutside = gable!.parts.flatMap(({ corners: around, sides }) =>
      around.flatMap(({ point }, index) => (sides[index] === 'outside' ? [point] : [])),
    )
    expect(Math.max(...distances)).toBeCloseTo(0, NEAR_DIGITS)
    expect(Math.min(...distances)).toBeCloseTo(-strip, NEAR_DIGITS)
    expect(onTheOutside.length).toBeGreaterThan(0)
    for (const point of onTheOutside) {
      expect(outFromTheFront(point)).toBeCloseTo(0, NEAR_DIGITS)
    }
  })
})

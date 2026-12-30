import { describe, expect, it } from 'vitest'
import {
  HOUSE_FLOOR_ID,
  HOUSE_WALL_THICKNESS_MM,
  houseFloor,
  houseProject,
  houseWall,
  houseWalls,
  southBay,
} from '../bay/bay-house-test-support'
import { sampleBoxBay } from '../bay/bay-test-support'
import { setBay, setBayFacetWindows } from '../commands/handlers/bay-commands'
import { removeElements } from '../commands/handlers/element-commands'
import { dispatcherFor } from '../commands/testing/room-record-fixtures'
import type { Bay } from '../model/bay'
import { DEFAULT_WALL_THICKNESS_MM } from '../model/factories'
import type { Roof, RoofEdgeKind } from '../model/roof'
import type { Project, Wall } from '../model/types'
import { outdoorFaceDrawList, storyExteriorRef } from '../paint/outdoor-face-surfaces'
import { roofOfCorners } from '../roof/joined-roof-samples-test-support'
import { nodesOf } from './nodes-of'
import {
  type CornerRow,
  expectParts,
  nodeOf,
  partsOf,
  wallOf,
} from './roof-gable-wall-parts-test-support'
import { roofKind } from './roof-kind'
import type { RoofSceneNode } from './roof-scene-node'
import { createSceneGraphDeriver } from './scene-graph-deriver'

const ROOF_ID = 'roof-bay'
const FRONT_FACET_ID = 'bay:bay-1:facet:1'
/** What the outside of a gable over the front of the bay is drawn as, the preferred one first. */
const OUTSIDE_OF_FRONT = outdoorFaceDrawList(FRONT_FACET_ID, 'right', HOUSE_FLOOR_ID)
const RIDGE_END_Y_MM = 3000
const PLACE_DIGITS = 3

/** The center line of the bay front, and the places of its two ends along the south wall. */
const FRONT_Y_MM = -600
const BAY_WEST_MM = 2800
const BAY_EAST_MM = 5200

interface Outline {
  west: number
  east: number
  south: number
}

/** The outer faces of the box bay when its facets are as thick as the walls of the house. */
const OUTER_FACES: Outline = { west: 2725, east: 5275, south: -675 }

/** A box bay 2400 wide and 600 deep in the middle of the south wall of the house. */
function boxBay(overrides: Partial<Bay> = {}): Bay {
  return sampleBoxBay({ side: 'negative', width: 2400, depth: 600, ...overrides })
}

/**
 * A roof with a gable on its south edge, which runs along `south` from `west` to `east`. The east
 * and west edges are eaves and the north edge is a gable, unless `sides` makes the east and west
 * edges gables: the north edge is then the eave that every roof needs.
 */
function gableRoof({ west, east, south }: Outline, sides: RoofEdgeKind = 'eave'): Roof {
  const north: RoofEdgeKind = sides === 'gable' ? 'eave' : 'gable'
  return roofOfCorners(ROOF_ID, [
    { point: { x: west, y: south }, kind: 'gable' },
    { point: { x: east, y: south }, kind: sides },
    { point: { x: east, y: RIDGE_END_Y_MM }, kind: north },
    { point: { x: west, y: RIDGE_END_Y_MM }, kind: sides },
  ])
}

function wallsOfThickness(thickness: number): Wall[] {
  return houseWalls().map((wall) => ({ ...wall, thickness }))
}

function houseUnderGable(
  bays: readonly Bay[],
  roof: Roof = gableRoof(OUTER_FACES),
  walls: Wall[] = houseWalls(),
): Project {
  return houseProject(houseFloor(bays, { walls, roofs: [roof] }))
}

function southGable(project: Project) {
  return wallOf(nodeOf(project, ROOF_ID), 'south')
}

/** The walls of the house and three drawn walls where the facets of the box bay stand. */
function wallsDrawnAsTheBay(): Wall[] {
  const atWest = { x: BAY_WEST_MM, y: 0 }
  const frontWest = { x: BAY_WEST_MM, y: FRONT_Y_MM }
  const frontEast = { x: BAY_EAST_MM, y: FRONT_Y_MM }
  const atEast = { x: BAY_EAST_MM, y: 0 }
  return [
    ...houseWalls(),
    houseWall('drawn-west', atWest, frontWest),
    houseWall('drawn-front', frontWest, frontEast),
    houseWall('drawn-east', frontEast, atEast),
  ]
}

interface FrontCase {
  source: string
  houseThickness: number
  bayThickness?: number
  thickness: number
  outline: Outline
}

const FRONT_CASES: FrontCase[] = [
  {
    source: 'the walls of the house',
    houseThickness: HOUSE_WALL_THICKNESS_MM,
    thickness: 150,
    outline: OUTER_FACES,
  },
  {
    source: 'thicker walls of the house',
    houseThickness: 300,
    thickness: 300,
    outline: { west: 2650, east: 5350, south: -750 },
  },
  {
    source: 'the bay itself',
    houseThickness: HOUSE_WALL_THICKNESS_MM,
    bayThickness: 100,
    thickness: 100,
    outline: { west: 2750, east: 5250, south: -650 },
  },
]

describe('a gable over a box bay', () => {
  it.each(FRONT_CASES)(
    'stands on the front of the bay with the thickness given by $source',
    ({ houseThickness, bayThickness, thickness, outline }) => {
      const bay = boxBay(bayThickness === undefined ? {} : { wallThickness: bayThickness })
      const walls = wallsOfThickness(houseThickness)

      const gable = southGable(houseUnderGable([bay], gableRoof(outline), walls))

      expect(gable.thickness).toBe(thickness)
      expect(gable.centerOffset).toBeCloseTo(thickness / 2, PLACE_DIGITS)
      expect(gable.outsideFallbacks).toEqual(OUTSIDE_OF_FRONT)
    },
  )

  it('is centered on a gable edge that runs along the center line of the front', () => {
    const centerLine = { west: BAY_WEST_MM, east: BAY_EAST_MM, south: FRONT_Y_MM }

    const gable = southGable(houseUnderGable([boxBay()], gableRoof(centerLine)))

    expect(gable.thickness).toBe(HOUSE_WALL_THICKNESS_MM)
    expect(gable.centerOffset).toBeCloseTo(0, PLACE_DIGITS)
    expect(gable.outsideFallbacks).toEqual(OUTSIDE_OF_FRONT)
  })

  it.each<[string, RoofEdgeKind]>([
    ['the front alone', 'eave'],
    ['the front and both sides', 'gable'],
  ])(
    'has, with gables over %s, the parts it would have over drawn walls in place of the facets',
    (_gables, sides) => {
      const roof = gableRoof(OUTER_FACES, sides)
      const overDrawn = nodeOf(houseUnderGable([], roof, wallsDrawnAsTheBay()), ROOF_ID)

      const overBay = nodeOf(houseUnderGable([boxBay()], roof), ROOF_ID)

      for (const drawn of overDrawn.gableWalls) {
        const rows = partsOf(drawn).map(({ corners }) =>
          corners.map(({ point, bottom, top }): CornerRow => [point.x, point.y, bottom, top]),
        )
        expectParts(wallOf(overBay, drawn.edgeId), rows)
      }
    },
  )
})

/** The project, its dispatcher, and the roof node of one deriver that follows the commands. */
function followedHouse() {
  const project = houseUnderGable([boxBay()])
  const derive = createSceneGraphDeriver()
  const roofNode = (): RoofSceneNode => {
    const [node] = nodesOf(derive(project), roofKind)
    if (node === undefined) throw new Error('no roof node')
    return node
  }
  return { project, dispatcher: dispatcherFor(project), roofNode }
}

describe('the roof node of a gable over a box bay', () => {
  it('follows a new wall thickness of the bay', () => {
    const { dispatcher, roofNode } = followedHouse()
    const before = roofNode()

    dispatcher.dispatch(setBay(HOUSE_FLOOR_ID, 'bay-1', { wallThickness: 200 }))

    const after = roofNode()
    expect(after).not.toBe(before)
    expect(wallOf(after, 'south').thickness).toBe(200)
  })

  it('falls back to the default wall when the bay is removed', () => {
    const { dispatcher, roofNode } = followedHouse()
    expect(wallOf(roofNode(), 'south').thickness).toBe(HOUSE_WALL_THICKNESS_MM)

    dispatcher.dispatch(removeElements([{ kind: 'bay', id: 'bay-1' }]))

    const gable = wallOf(roofNode(), 'south')
    expect(gable.thickness).toBe(DEFAULT_WALL_THICKNESS_MM)
    expect(gable.outsideFallbacks).toEqual([storyExteriorRef(HOUSE_FLOOR_ID)])
  })

  it('stays the same node when a window of a facet changes', () => {
    const { project, dispatcher, roofNode } = followedHouse()
    const before = roofNode()
    const window = { type: 'double-hung-window', height: 1200, sillHeight: 700 }

    dispatcher.dispatch(setBayFacetWindows(HOUSE_FLOOR_ID, 'bay-1', [{ facet: 1, window }]))

    expect(project.floors[0]?.bays?.[0]?.facets?.[1]?.window).toEqual(window)
    expect(roofNode()).toBe(before)
  })
})

describe('a square gable over a canted bay', () => {
  it('stands on the front facet and keeps the whole width of the roof edge', () => {
    const gable = southGable(houseUnderGable([southBay()]))

    expect(gable.thickness).toBe(HOUSE_WALL_THICKNESS_MM)
    expect(gable.centerOffset).toBeCloseTo(HOUSE_WALL_THICKNESS_MM / 2, PLACE_DIGITS)
    expect(gable.outsideFallbacks).toEqual(OUTSIDE_OF_FRONT)
    const places = partsOf(gable).flatMap(({ corners }) => corners.map(({ point }) => point.x))
    expect(Math.min(...places)).toBeCloseTo(OUTER_FACES.west, PLACE_DIGITS)
    expect(Math.max(...places)).toBeCloseTo(OUTER_FACES.east, PLACE_DIGITS)
  })
})

describe('a gable over a drawn wall with a canted bay below it', () => {
  it('stands on the drawn wall, with the same parts as without the bay', () => {
    const overHouse = { west: -75, east: 8075, south: -75 }
    const withoutBay = southGable(houseUnderGable([], gableRoof(overHouse)))

    const gable = southGable(houseUnderGable([southBay()], gableRoof(overHouse)))

    expect(gable.thickness).toBe(HOUSE_WALL_THICKNESS_MM)
    expect(gable.centerOffset).toBe(HOUSE_WALL_THICKNESS_MM / 2)
    expect(gable.outsideFallbacks).toEqual(outdoorFaceDrawList('south', 'right', HOUSE_FLOOR_ID))
    expect(gable.parts).toEqual(withoutBay.parts)
  })
})

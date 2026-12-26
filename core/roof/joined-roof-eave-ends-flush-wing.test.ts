import { describe, expect, it } from 'vitest'
import { pointInPolygon } from '../geometry/polygon'
import type { Point, Project } from '../model/types'
import type { Roof, RoofEdgeKind } from '../model/roof'
import { eavesAlone, joinedEavesOf } from './joined-roof-eaves-test-support'
import { bothOrders, turned, turnedPoint } from './joined-roof-gutter-runs-test-support'
import { roofOfCorners } from './joined-roof-samples-test-support'
import { turnedBack } from './roof-eave-ends-test-support'
import type { RoofEaveEnd, RoofEaves, RoofFascia } from './roof-eaves'

/** A board in an upright plane, its outline as (distance along the plane, height). */
interface Board {
  name: string
  outline: Point[]
}

/** An upright plane of the unturned building, and the way the boards to read in it face. */
interface Plane {
  axis: 'x' | 'y'
  at: number
  faces: 1 | -1
  /** The stretch along the plane in which to read them. */
  from: number
  to: number
}

const IN_PLANE_MM = 1
const GRID_MM = 20
/** Off every whole 10 mm, so that no sample falls on the edge of a board. */
const ALONG_OFFSET_MM = 7
const HEIGHT_OFFSET_MM = 5
const LOWEST_MM = 2100
const HIGHEST_MM = 2800

const OUTWARD = { south: -1, north: 1, east: 1, west: -1 } as const

const across = (plane: Plane): 'x' | 'y' => (plane.axis === 'x' ? 'y' : 'x')

const isInPlane = (plane: Plane, points: readonly Point[]): boolean =>
  points.every((point) => Math.abs(point[plane.axis] - plane.at) <= IN_PLANE_MM)

/** The outward side of an upright loop along `axis`, counterclockwise seen from outside. */
function facingOf({ corners }: RoofEaveEnd, axis: 'x' | 'y'): number {
  const twiceArea = corners.reduce((sum, corner, index) => {
    const next = corners[(index + 1) % corners.length]!
    return axis === 'x'
      ? sum + (corner.y - next.y) * (corner.height + next.height)
      : sum + (corner.height - next.height) * (corner.x + next.x)
  }, 0)
  return Math.sign(twiceArea)
}

function endBoards(ends: readonly RoofEaveEnd[], plane: Plane): Board[] {
  return ends
    .filter((end) => isInPlane(plane, end.corners) && facingOf(end, plane.axis) === plane.faces)
    .map((end) => ({
      name: `${end.roofId}.${end.edgeId}.${end.kind}`,
      outline: end.corners.map((corner) => ({ x: corner[across(plane)], y: corner.height })),
    }))
}

function fasciaBoards(fascias: readonly RoofFascia[], plane: Plane, degrees: number): Board[] {
  return fascias.flatMap(({ roofId, edgeId, from, to, bottom, top }) => {
    const line = [from, to].map((point) => turnedPoint(point, -degrees))
    const faces = OUTWARD[edgeId as keyof typeof OUTWARD]
    if (!isInPlane(plane, line) || faces !== plane.faces) {
      return []
    }
    const [start, end] = line.map((point) => point[across(plane)]) as [number, number]
    const outline = [
      { x: start, y: bottom },
      { x: end, y: bottom },
      { x: end, y: top },
      { x: start, y: top },
    ]
    return [{ name: `${roofId}.${edgeId}.fascia`, outline }]
  })
}

const boardsOf = (eaves: RoofEaves, plane: Plane, degrees: number): Board[] => [
  ...endBoards(turnedBack(eaves.eaveEnds, degrees), plane),
  ...fasciaBoards(eaves.fascias, plane, degrees),
]

function stepsBetween(from: number, to: number, offset: number): number[] {
  const count = Math.floor((to - from - offset) / GRID_MM) + 1
  return Array.from({ length: count }, (_, step) => from + offset + step * GRID_MM)
}

const samplesOf = ({ from, to }: Plane): Point[] =>
  stepsBetween(from, to, ALONG_OFFSET_MM).flatMap((x) =>
    stepsBetween(LOWEST_MM, HIGHEST_MM, HEIGHT_OFFSET_MM).map((y) => ({ x, y })),
  )

const HOUSE = 'house'
const WING = 'wing'

/**
 * What draws each spot of the opening that the two roofs have between them when each stands
 * alone, listed where it is not exactly one board.
 */
function notDrawnOnce(project: Pick<Project, 'floors'>, plane: Plane, degrees: number): string[] {
  const boards = (read: typeof eavesAlone): Board[] =>
    [HOUSE, WING].flatMap((id) => boardsOf(read(project, id), plane, degrees))
  const alone = boards(eavesAlone)
  const joined = boards(joinedEavesOf)
  const covering = (all: Board[], spot: Point): string[] =>
    all.filter(({ outline }) => pointInPolygon(spot, outline)).map(({ name }) => name)
  const wrong = samplesOf(plane)
    .filter((spot) => covering(alone, spot).length > 0)
    .map((spot) => covering(joined, spot))
    .filter((names) => names.length !== 1)
    .map((names) => names.sort().join(' + ') || 'nothing')
  return [...new Set(wrong)]
}

const HOUSE_WIDTH_MM = 10000
const HOUSE_DEPTH_MM = 8000
const WING_WIDTH_MM = 4000
const WING_DEPTH_MM = 5000
const EAVE_OVERHANG_MM = 400
const LEVEL_PLATE_MM = 2700
/** Past the widest rake of the cases. */
const PAST_THE_CORNER_MM = 600
/** Past the rake corner of the house and on along the fascia of the wing. */
const ALONG_THE_WING_MM = 800

interface FlushWing {
  side: 'east' | 'west'
  back: RoofEdgeKind
  rake: number
  housePlate: number
  wingPlate: number
  degrees: number
}

function rectangle(
  id: string,
  [southWest, northEast]: [Point, Point],
  kinds: readonly [RoofEdgeKind, RoofEdgeKind, RoofEdgeKind, RoofEdgeKind],
): Roof {
  return roofOfCorners(id, [
    { point: southWest, kind: kinds[0] },
    { point: { x: northEast.x, y: southWest.y }, kind: kinds[1] },
    { point: northEast, kind: kinds[2] },
    { point: { x: southWest.x, y: northEast.y }, kind: kinds[3] },
  ])
}

/** A gable-ended house with a wing to its south, one eave wall of which is flush with a gable wall. */
function flushWingProjects({ side, back, rake, housePlate, wingPlate, degrees }: FlushWing) {
  const west = side === 'west' ? 0 : HOUSE_WIDTH_MM - WING_WIDTH_MM
  const house: Roof = {
    ...rectangle(
      HOUSE,
      [
        { x: 0, y: 0 },
        { x: HOUSE_WIDTH_MM, y: HOUSE_DEPTH_MM },
      ],
      ['eave', 'gable', 'eave', 'gable'],
    ),
    rakeOverhang: rake,
    plateHeight: housePlate,
  }
  const wing: Roof = {
    ...rectangle(
      WING,
      [
        { x: west, y: -WING_DEPTH_MM },
        { x: west + WING_WIDTH_MM, y: 0 },
      ],
      ['gable', 'eave', back, 'eave'],
    ),
    rakeOverhang: rake,
    plateHeight: wingPlate,
  }
  return bothOrders(turned(house, degrees), turned(wing, degrees))
}

/** The plane of the south wall of the house, beyond the corner that the wing is flush with. */
function houseWallPlane(side: FlushWing['side']): Plane {
  const wall = { axis: 'y', at: 0, faces: 1 } as const
  return side === 'east'
    ? { ...wall, from: HOUSE_WIDTH_MM, to: HOUSE_WIDTH_MM + PAST_THE_CORNER_MM }
    : { ...wall, from: -PAST_THE_CORNER_MM, to: 0 }
}

/** The plane of the eave line of the wing, which is also the rake line of the house. */
function sharedEaveAndRakePlane(side: FlushWing['side']): Plane {
  const line = { axis: 'x', from: -ALONG_THE_WING_MM, to: 0 } as const
  return side === 'east'
    ? { ...line, at: HOUSE_WIDTH_MM + EAVE_OVERHANG_MM, faces: 1 }
    : { ...line, at: -EAVE_OVERHANG_MM, faces: -1 }
}

const SIDES_AND_TURNS = (['east', 'west'] as const).flatMap((side) =>
  [0, 17].map((degrees) => ({ side, degrees })),
)

const AGAINST_THE_WALL = [0, 300, 400, 500].flatMap((rake) =>
  [LEVEL_PLATE_MM, 2750, 2600].flatMap((housePlate) =>
    SIDES_AND_TURNS.map((turn) => ({ ...turn, rake, housePlate })),
  ),
)

describe('joinedRoofEaves an abutting wing flush with a house corner, at the house wall', () => {
  it.each(AGAINST_THE_WALL)(
    'draws each spot past the $side corner once, rake $rake mm, house plate $housePlate mm, turned by $degrees degrees',
    ({ side, degrees, rake, housePlate }) => {
      const wing = { side, degrees, rake, housePlate, wingPlate: LEVEL_PLATE_MM }

      for (const project of flushWingProjects({ ...wing, back: 'abutting' })) {
        expect(notDrawnOnce(project, houseWallPlane(side), degrees)).toEqual([])
      }
    },
  )
})

const ON_ONE_LINE = (['abutting', 'gable'] as const).flatMap((back) =>
  [LEVEL_PLATE_MM, 2620].flatMap((wingPlate) =>
    SIDES_AND_TURNS.map((turn) => ({ ...turn, back, wingPlate })),
  ),
)

describe('joinedRoofEaves a flush wing whose eave line is the rake line of the house', () => {
  it.each(ON_ONE_LINE)(
    'draws each spot of the $side line once, the back $back, wing plate $wingPlate mm, turned by $degrees degrees',
    ({ side, degrees, back, wingPlate }) => {
      const wing = { side, degrees, back, wingPlate, housePlate: LEVEL_PLATE_MM }

      for (const project of flushWingProjects({ ...wing, rake: EAVE_OVERHANG_MM })) {
        expect(notDrawnOnce(project, sharedEaveAndRakePlane(side), degrees)).toEqual([])
      }
    },
  )
})

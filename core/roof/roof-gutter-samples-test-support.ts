// Invented roofs with box gutters, and the helpers their derivation tests share. The plate is at
// 3000 mm. At pitch 0.5 and an overhang of 400, the eave line stands at 2800, a 125 mm deep trough
// has its floor at 2675, and the roof surface 200 mm in from the eave line is at 2900.
import { expect } from 'vitest'
import { createRoof, deriveRoofGeometry } from '../index'
import type {
  NewRoofEdge,
  NewRoofOptions,
  Point,
  Roof,
  RoofEdge,
  RoofGeometry,
  RoofGutter,
  RoofGutterFloor,
  RoofGutterSide,
} from '../index'
import { expectWellShapedFace, isSamePointSet } from './roof-samples-test-support'

export const GUTTER_ROOF_PLATE_MM = 3000
export const NO_PARTS = { floors: [], sides: [], ends: [] }
/** The gutter of the 10 m by 8 m house. */
export const HOUSE_GUTTER: RoofGutter = { kind: 'box', width: 200, depth: 125, liner: 'terne' }

const FLOOR = { defaultCeilingHeight: GUTTER_ROOF_PLATE_MM }
const CLOSE_DIGITS = 3

type Overrides = Partial<Omit<NewRoofOptions, 'edges'>>

const HOUSE_EDGES: NewRoofEdge[] = [
  { id: 'south', start: { x: 0, y: 0 } },
  { id: 'east', start: { x: 10000, y: 0 } },
  { id: 'north', start: { x: 10000, y: 8000 } },
  { id: 'west', start: { x: 0, y: 8000 } },
]

/** The edges with the gutter on every eave, and on no other edge. */
function withEaveGutters(edges: readonly NewRoofEdge[], gutter: RoofGutter): NewRoofEdge[] {
  return edges.map((edge) => ((edge.kind ?? 'eave') === 'eave' ? { ...edge, gutter } : edge))
}

function withoutEdgeGutter(edge: RoofEdge): RoofEdge {
  const bare = { ...edge }
  delete bare.gutter
  return bare
}

/** A 10 m by 8 m hip roof with a 200 by 125 mm box gutter on every eave. */
export function gutteredHipRoof(overrides: Overrides = {}): Roof {
  return createRoof({
    id: 'gutter-hip',
    edges: withEaveGutters(HOUSE_EDGES, HOUSE_GUTTER),
    pitch: 0.5,
    overhang: 400,
    rakeOverhang: 400,
    plateHeight: GUTTER_ROOF_PLATE_MM,
    ...overrides,
  })
}

/** The same house with gable ends to the east and west, and a rake overhang of 300 mm. */
export function gutteredGableRoof(): Roof {
  const roof = gutteredHipRoof({ id: 'gutter-gable', rakeOverhang: 300 })
  const outline = roof.outline.map((edge) =>
    edge.id === 'east' || edge.id === 'west'
      ? { ...withoutEdgeGutter(edge), kind: 'gable' as const }
      : edge,
  )
  return { ...roof, outline }
}

const LEAN_TO_EDGES: NewRoofEdge[] = [
  { id: 'south', start: { x: 0, y: 0 } },
  { id: 'east', start: { x: 4000, y: 0 } },
  { id: 'north', start: { x: 4000, y: 3000 }, kind: 'abutting' },
  { id: 'west', start: { x: 0, y: 3000 } },
]

/** A 4 m by 3 m hip whose north side runs against a wall, with a 150 by 100 mm box gutter. */
export function gutteredLeanToRoof(): Roof {
  return createRoof({
    id: 'gutter-lean-to',
    edges: withEaveGutters(LEAN_TO_EDGES, { kind: 'box', width: 150, depth: 100, liner: 'terne' }),
    pitch: 0.5,
    overhang: 300,
    rakeOverhang: 300,
    plateHeight: GUTTER_ROOF_PLATE_MM,
  })
}

const SHORT_EAVE_EDGES: NewRoofEdge[] = [
  { id: 'south', start: { x: 0, y: 0 } },
  { id: 'east', start: { x: 6000, y: 0 } },
  { id: 'northeast', start: { x: 6000, y: 3000 }, kind: 'gable' },
  { id: 'north', start: { x: 3200, y: 5800 } },
  { id: 'northwest', start: { x: 2800, y: 5800 }, kind: 'gable' },
  { id: 'west', start: { x: 0, y: 3000 } },
]

/**
 * A hip whose two gable sides close in on a short north eave. With no rake overhang they meet
 * before the north eave line, so the north eave has a soffit and no fascia.
 */
export function gutteredShortEaveRoof(): Roof {
  return createRoof({
    id: 'gutter-short-eave',
    edges: withEaveGutters(SHORT_EAVE_EDGES, HOUSE_GUTTER),
    pitch: 0.5,
    overhang: 400,
    rakeOverhang: 0,
    plateHeight: GUTTER_ROOF_PLATE_MM,
  })
}

export function withoutGutter(roof: Roof): Roof {
  return { ...roof, outline: roof.outline.map(withoutEdgeGutter) }
}

export function geometryOf(roof: Roof): RoofGeometry {
  return deriveRoofGeometry(roof, FLOOR)
}

function only<T>(items: readonly T[], what: string): T {
  const [first, ...others] = items
  if (first === undefined || others.length > 0) {
    throw new Error(`Expected one ${what}, found ${items.length}`)
  }
  return first
}

export function edgeIdsOf(parts: readonly { edgeId: string }[]): string[] {
  return parts.map((part) => part.edgeId).sort()
}

export interface ExpectedTroughFloor {
  edgeId: string
  height: number
  corners: readonly Point[]
}

/** The one floor of an edge, level at the expected height and counterclockwise seen from above. */
export function expectTroughFloor(
  floors: readonly RoofGutterFloor[],
  expected: ExpectedTroughFloor,
): void {
  const floor = only(
    floors.filter((candidate) => candidate.edgeId === expected.edgeId),
    `trough floor on ${expected.edgeId}`,
  )
  expect(floor.height).toBeCloseTo(expected.height, CLOSE_DIGITS)
  expect(isSamePointSet(floor.corners, expected.corners), JSON.stringify(floor.corners)).toBe(true)
  expectWellShapedFace(floor.corners)
}

export type ExpectedLining = Omit<RoofGutterSide, 'roofId'>

function near({ x, y }: Point) {
  return { x: expect.closeTo(x, CLOSE_DIGITS), y: expect.closeTo(y, CLOSE_DIGITS) }
}

/** The one lining of an edge and kind. Its direction matters: it faces the right-hand side. */
export function expectLining(
  sides: readonly RoofGutterSide[],
  roofId: string,
  expected: ExpectedLining,
): void {
  const { edgeId, kind, from, to, bottom, top } = expected
  const side = only(
    sides.filter((candidate) => candidate.edgeId === edgeId && candidate.kind === kind),
    `${kind} lining on ${edgeId}`,
  )
  expect(side).toEqual({
    roofId,
    edgeId,
    kind,
    from: near(from),
    to: near(to),
    bottom: expect.closeTo(bottom, CLOSE_DIGITS),
    top: expect.closeTo(top, CLOSE_DIGITS),
  })
}

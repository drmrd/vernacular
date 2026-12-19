import { describe, expect, it } from 'vitest'
import { deriveRoofGeometry } from '../index'
import type { Roof } from '../model/roof'
import { gambrelRoof, mansardRoof, SIDES } from './two-plane-roof-samples-test-support'

const FLOOR = { defaultCeilingHeight: 2438 }
const EAVE_OVERHANG_MM = 300
const GAMBREL_EAVE_END_COUNT = 4

interface Corner {
  x: number
  y: number
  height: number
}

const LOWER_CORNERS: Record<string, Corner[]> = {
  south: [
    { x: 0, y: 0, height: 3000 },
    { x: 10000, y: 0, height: 3000 },
    { x: 9000, y: 1000, height: 5000 },
    { x: 1000, y: 1000, height: 5000 },
  ],
  east: [
    { x: 10000, y: 0, height: 3000 },
    { x: 10000, y: 8000, height: 3000 },
    { x: 9000, y: 7000, height: 5000 },
    { x: 9000, y: 1000, height: 5000 },
  ],
  north: [
    { x: 10000, y: 8000, height: 3000 },
    { x: 0, y: 8000, height: 3000 },
    { x: 1000, y: 7000, height: 5000 },
    { x: 9000, y: 7000, height: 5000 },
  ],
  west: [
    { x: 0, y: 8000, height: 3000 },
    { x: 0, y: 0, height: 3000 },
    { x: 1000, y: 1000, height: 5000 },
    { x: 1000, y: 7000, height: 5000 },
  ],
}

const UPPER_CORNERS: Record<string, Corner[]> = {
  south: [
    { x: 1000, y: 1000, height: 5000 },
    { x: 9000, y: 1000, height: 5000 },
    { x: 6000, y: 4000, height: 6500 },
    { x: 4000, y: 4000, height: 6500 },
  ],
  east: [
    { x: 9000, y: 1000, height: 5000 },
    { x: 9000, y: 7000, height: 5000 },
    { x: 6000, y: 4000, height: 6500 },
  ],
  north: [
    { x: 9000, y: 7000, height: 5000 },
    { x: 1000, y: 7000, height: 5000 },
    { x: 4000, y: 4000, height: 6500 },
    { x: 6000, y: 4000, height: 6500 },
  ],
  west: [
    { x: 1000, y: 7000, height: 5000 },
    { x: 1000, y: 1000, height: 5000 },
    { x: 4000, y: 4000, height: 6500 },
  ],
}

/** Rounds to whole millimeters; adding 0 turns a rounded -0 into 0. */
function roundMm(value: number): number {
  return Math.round(value) + 0
}

/** The corners ordered by position, so a failure shows coordinates and ignores where a face starts. */
function sortedCorners(corners: readonly Corner[]): Corner[] {
  return corners
    .map(({ x, y, height }) => ({ x: roundMm(x), y: roundMm(y), height: roundMm(height) }))
    .sort((a, b) => a.x - b.x || a.y - b.y)
}

function cornersByEdge(faces: readonly { edgeId: string; corners: readonly Corner[] }[]) {
  return Object.fromEntries(faces.map((face) => [face.edgeId, sortedCorners(face.corners)]))
}

function expectedCorners(table: Record<string, Corner[]>) {
  return Object.fromEntries(Object.entries(table).map(([edgeId, c]) => [edgeId, sortedCorners(c)]))
}

function withoutProfile(roof: Roof): Roof {
  const plain = { ...roof }
  delete plain.profile
  return plain
}

describe('the faces of a mansard', () => {
  const faces = deriveRoofGeometry(mansardRoof(), FLOOR).faces

  it('are four lower faces in outline order, then four upper faces', () => {
    expect(faces.map((face) => face.edgeId)).toStrictEqual([...SIDES, ...SIDES])
  })

  it('give each lower face the corners from the plate up to the break', () => {
    const lower = faces.slice(0, SIDES.length)

    expect(cornersByEdge(lower)).toEqual(expectedCorners(LOWER_CORNERS))
  })

  it('give each upper face the corners from the break up to the ridge', () => {
    const upper = faces.slice(SIDES.length)

    expect(cornersByEdge(upper)).toEqual(expectedCorners(UPPER_CORNERS))
  })

  it('mark the upper faces with tier 1 and leave the tier off the lower faces', () => {
    expect(faces.map((face) => ('tier' in face ? face.tier : 'none'))).toStrictEqual([
      ...SIDES.map(() => 'none'),
      ...SIDES.map(() => 1),
    ])
  })

  it('have soffits, fascias, and eave ends only for the four eaves, as on a plain hip', () => {
    const mansard = deriveRoofGeometry(mansardRoof({ overhang: EAVE_OVERHANG_MM }), FLOOR)
    const hip = deriveRoofGeometry(
      withoutProfile(mansardRoof({ overhang: EAVE_OVERHANG_MM })),
      FLOOR,
    )

    expect(mansard.soffits).toEqual(hip.soffits)
    expect(mansard.fascias).toEqual(hip.fascias)
    expect(mansard.eaveEnds).toEqual(hip.eaveEnds)
  })
})

describe('the faces of a gambrel', () => {
  it('have the soffits, fascias, and eave ends of the same roof without a profile', () => {
    const gambrel = deriveRoofGeometry(gambrelRoof({ overhang: EAVE_OVERHANG_MM }), FLOOR)
    const plain = deriveRoofGeometry(
      withoutProfile(gambrelRoof({ overhang: EAVE_OVERHANG_MM })),
      FLOOR,
    )

    expect(gambrel.eaveEnds).toHaveLength(GAMBREL_EAVE_END_COUNT)
    expect(gambrel.eaveEnds).toEqual(plain.eaveEnds)
    expect(gambrel.soffits).toEqual(plain.soffits)
    expect(gambrel.fascias).toEqual(plain.fascias)
  })
})

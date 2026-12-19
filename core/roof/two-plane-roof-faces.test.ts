import { describe, expect, it } from 'vitest'
import { deriveRoofGeometry } from '../index'
import type { Roof } from '../model/roof'
import { isSamePointSet } from './roof-samples-test-support'
import { mansardRoof } from './two-plane-roof-samples-test-support'

const FLOOR = { defaultCeilingHeight: 2438 }
const SIDES = ['south', 'east', 'north', 'west']
const EAVE_OVERHANG_MM = 300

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

    expect(
      lower.map((face) => isSamePointSet(face.corners, LOWER_CORNERS[face.edgeId] ?? [])),
    ).toEqual(SIDES.map(() => true))
  })

  it('give each upper face the corners from the break up to the ridge', () => {
    const upper = faces.slice(SIDES.length)

    expect(
      upper.map((face) => isSamePointSet(face.corners, UPPER_CORNERS[face.edgeId] ?? [])),
    ).toEqual(SIDES.map(() => true))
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

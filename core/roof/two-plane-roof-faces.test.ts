import { describe, expect, it } from 'vitest'
import { deriveRoofGeometry } from '../index'
import {
  cornersByEdge,
  expectedCorners,
  LOWER_CORNERS,
  UPPER_CORNERS,
} from './two-plane-roof-corners-test-support'
import {
  gambrelRoof,
  mansardRoof,
  SIDES,
  withoutProfile,
} from './two-plane-roof-samples-test-support'

const FLOOR = { defaultCeilingHeight: 2438 }
const EAVE_OVERHANG_MM = 300
const GAMBREL_EAVE_END_COUNT = 4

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

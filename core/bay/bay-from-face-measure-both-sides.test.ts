import { describe, expect, it } from 'vitest'
import type { Bay } from '../model/bay'
import { bayFaceMeasures, type BayFace } from './bay-face-measures'
import { bayFromFaceMeasure } from './bay-from-face-measure'
import { HOUSE_WALL_THICKNESS_MM, southBay } from './bay-house-test-support'
import { sampleBowBay, sampleBoxBay } from './bay-test-support'

const DIGITS = 2
const ANGLE_DIGITS = 3
const HOST = HOUSE_WALL_THICKNESS_MM
const TYPED_LENGTH_MM = 1000
const FACES: BayFace[] = ['outer', 'inner']

function typeBothSides(bay: Bay, face: BayFace): Bay {
  return bayFromFaceMeasure(bay, HOST, { face, measure: 'sides', value: TYPED_LENGTH_MM })
}

/** The lengths of the two sides at this face, the first and the last of the three facets. */
function sideLengths(bay: Bay, face: BayFace): [number, number] {
  const [start, , end] = bayFaceMeasures(bay, HOST, face).facetLengths as [number, number, number]
  return [start, end]
}

/**
 * A side reads the depth at the face over the sine of its angle. The sample bay is 600 deep, and
 * facet walls as thick as the host show that depth at both faces: sin a = 600 / 1000. Facet walls
 * of 100 mm show 575 outside and 625 inside.
 */
describe('a side length typed for both sides of a canted bay', () => {
  it.each<{ given: string; face: BayFace; overrides: Partial<Bay>; angle: number }>([
    { given: 'facet walls as thick as the host', face: 'outer', overrides: {}, angle: 36.8699 },
    { given: 'facet walls as thick as the host', face: 'inner', overrides: {}, angle: 36.8699 },
    {
      given: 'facet walls thinner than the host',
      face: 'outer',
      overrides: { wallThickness: 100 },
      angle: 35.0997,
    },
    {
      given: 'facet walls thinner than the host',
      face: 'inner',
      overrides: { wallThickness: 100 },
      angle: 38.6822,
    },
    {
      given: 'a second stored angle',
      face: 'outer',
      overrides: { endSideAngle: 60 },
      angle: 36.8699,
    },
    {
      given: 'a second stored angle',
      face: 'inner',
      overrides: { endSideAngle: 60 },
      angle: 36.8699,
    },
  ])(
    'stores one angle that both sides read back, with $given, at the $face face',
    ({ face, overrides, angle }) => {
      const bay = southBay(overrides)

      const result = typeBothSides(bay, face)

      expect(result.sideAngle).toBeCloseTo(angle, ANGLE_DIGITS)
      expect(result).not.toHaveProperty('endSideAngle')
      const [start, end] = sideLengths(result, face)
      expect(start).toBeCloseTo(TYPED_LENGTH_MM, DIGITS)
      expect(end).toBeCloseTo(TYPED_LENGTH_MM, DIGITS)
      expect(result.depth).toBe(bay.depth)
      expect(result.width).toBe(bay.width)
    },
  )

  it.each<[string, Bay]>([
    ['a box bay', sampleBoxBay({ side: 'negative' })],
    ['a bow', sampleBowBay({ side: 'negative' })],
  ])('leaves %s as it was at either face', (_name, bay) => {
    for (const face of FACES) {
      expect(typeBothSides(bay, face), face).toEqual(bay)
    }
  })
})

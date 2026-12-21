import { describe, expect, it } from 'vitest'
import type { RoofEdge } from '../model/roof'
import { edgeKindsForForm, roofFormOf, roofFormsFor } from '../roof/roof-form'
import {
  entryBayPorch,
  insideCornerPorch,
  teePorch,
  threeSidedPorch,
  wrapAroundPorch,
} from './porch-inside-corner-samples-test-support'
import { porchRoof } from './porch-roof'
import { porchRoofSides } from './porch-roof-bodies'
import { samplePorch } from './porch-samples-test-support'

const TEE_EAST_END_MM = 8000

function roofOutlineOfSample(): RoofEdge[] {
  const roof = porchRoof(samplePorch())
  if (roof === undefined) throw new Error('The sample porch has no roof body')
  return roof.outline
}

describe('the roof forms that the roof model reads from the outline of a rectangle porch', () => {
  it('offers hip, gable, and shed, and reads the sample porch as a hip', () => {
    const outline = roofOutlineOfSample()

    expect(roofFormsFor(outline)).toStrictEqual(['hip', 'gable', 'shed'])
    expect(roofFormOf(outline)).toBe('hip')
  })

  it('gives a gable roof its eaves on the sides and a shed roof its one eave away from the wall', () => {
    const outline = roofOutlineOfSample()

    expect(edgeKindsForForm(outline, 'gable')).toStrictEqual({
      south: 'gable',
      east: 'eave',
      north: 'abutting',
      west: 'eave',
    })
    expect(edgeKindsForForm(outline, 'shed')).toStrictEqual({
      south: 'eave',
      east: 'gable',
      north: 'abutting',
      west: 'gable',
    })
  })
})

describe('the roof sides that the rows of the porch inspector list', () => {
  it.each([
    ['the rectangle sample', samplePorch(), [['south'], ['east'], ['west']]],
    [
      'the wrap-around porch',
      wrapAroundPorch(),
      [['south'], ['east-end'], ['north-end'], ['west']],
    ],
    [
      'the three-sided porch',
      threeSidedPorch(),
      [['south'], ['east'], ['east-end'], ['west-end'], ['west']],
    ],
    [
      'the porch with an inside corner',
      insideCornerPorch(),
      [['south'], ['bay-west'], ['bay-south'], ['west-end']],
    ],
    [
      'the porch with an entry bay',
      entryBayPorch(),
      [
        ['front-west', 'front-east'],
        ['bay-west'],
        ['bay-front'],
        ['bay-east'],
        ['east-end'],
        ['west-end'],
      ],
    ],
    [
      'the T porch',
      teePorch(TEE_EAST_END_MM),
      [['front'], ['east-end'], ['rear-open'], ['side-open'], ['side-end'], ['west-end']],
    ],
  ])('are one for each slope of %s, in outline order of their first edges', (_name, porch, ids) => {
    expect(porchRoofSides(porch).map((side) => side.edgeIds)).toStrictEqual(ids)
  })
})

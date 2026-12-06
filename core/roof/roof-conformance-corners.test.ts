import { describe, expect, it } from 'vitest'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { Roof } from '../model/roof'
import { roofBody } from './roof-body'
import {
  cornersMissingFromNeighbors,
  cornersOffOwnPlane,
  distanceToSegment,
  facesOf,
} from './roof-face-test-support'
import {
  FIVE_EDGE_ROOF_WITH_TWO_BENT_EAVES,
  NINE_EDGE_ROOF_OF_NEAR_STRAIGHT_EAVES,
  SIX_EDGE_STEEP_ROOF_WITH_A_BENT_EAVE,
} from './roof-conformance-samples-test-support'
import { roofLines, type RoofLine, type RoofLineKind } from './roof-lines'
import { expectWellShapedFace } from './roof-samples-test-support'

const FLOOR = { defaultCeilingHeight: 2438 }
const CREASE_KINDS: readonly RoofLineKind[] = ['ridge', 'hip', 'valley']

function lengthOf({ from, to }: RoofLine): number {
  return Math.hypot(to.x - from.x, to.y - from.y)
}

function isInside(line: RoofLine, longer: RoofLine): boolean {
  return [line.from, line.to].every(
    (end) => distanceToSegment(end, longer.from, longer.to) <= LENGTH_TOLERANCE_MM,
  )
}

function creasesInsideALongerCrease(roof: Roof): RoofLine[] {
  const creases = roofLines(roofBody(roof, FLOOR)).filter(({ kind }) => CREASE_KINDS.includes(kind))

  return creases.filter((line) =>
    creases.some((other) => lengthOf(other) > lengthOf(line) && isInside(line, other)),
  )
}

describe.each([
  ['a five-edge roof with two bent halves of one eave', FIVE_EDGE_ROOF_WITH_TWO_BENT_EAVES],
  ['a nine-edge roof of near-straight eaves', NINE_EDGE_ROOF_OF_NEAR_STRAIGHT_EAVES],
  ['a steep six-edge roof with a bent eave', SIX_EDGE_STEEP_ROOF_WITH_A_BENT_EAVE],
])('roofFaces on %s', (_label, roof) => {
  it('gives a face every corner that two other faces share on its boundary', () => {
    expect(cornersMissingFromNeighbors(roof)).toEqual([])
  })

  it('lists each hip once, with no crease inside a longer one', () => {
    expect(creasesInsideALongerCrease(roof)).toEqual([])
  })

  it('keeps every corner on the eave plane of its own face', () => {
    expect(cornersOffOwnPlane(roof)).toEqual([])
  })

  it('gives every face a well-shaped outline with no zero-width needle', () => {
    for (const { corners } of facesOf(roof)) {
      expectWellShapedFace(corners)
    }
  })
})

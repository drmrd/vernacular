import { describe, expect, it } from 'vitest'
import { teePorch } from './porch-inside-corner-samples-test-support'
import {
  bodySidesOf,
  expectedBodies,
  storedFromEveryCorner,
  type BodySide,
} from './porch-roof-body-sides-test-support'

/**
 * The T of the samples has its back along the house wall from x = 0 to 3000 (the front-wall edge),
 * then the mouth of the side arm from x = 3000 to 5000, then an open stretch from x = 5000 to the
 * east end. The rectangle across the front is divided at the end of the wall, into a lean-to piece
 * along the wall and a piece with an eave along the open stretch, which overlap across the mouth.
 * The side arm is a rectangle of its own.
 */
function leanToPiece(): BodySide[] {
  return [
    ['front', 'eave', 0, -2000, 5000, -2000],
    ['side-open', 'eave', 5000, -2000, 5000, 0],
    ['front-wall', 'abutting', 5000, 0, 0, 0],
    ['west-end', 'eave', 0, 0, 0, -2000],
  ]
}

function openPiece(eastEndX: number): BodySide[] {
  return [
    ['front', 'eave', 3000, -2000, eastEndX, -2000],
    ['east-end', 'eave', eastEndX, -2000, eastEndX, 0],
    ['rear-open', 'eave', eastEndX, 0, 3000, 0],
    ['side-wall', 'abutting', 3000, 0, 3000, -2000],
  ]
}

function sideArm(): BodySide[] {
  return [
    ['front', 'eave', 3000, -2000, 5000, -2000],
    ['side-open', 'eave', 5000, -2000, 5000, 4000],
    ['side-end', 'eave', 5000, 4000, 3000, 4000],
    ['side-wall', 'abutting', 3000, 4000, 3000, -2000],
  ]
}

function teeBodies(eastEndX: number): string[][] {
  return expectedBodies(leanToPiece(), openPiece(eastEndX), sideArm())
}

describe('the roof bodies of a porch whose front arm runs on past its side arm', () => {
  it.each([7000, 8000, 12000])(
    'are a lean-to piece along the wall, an open piece, and the side arm, with the east end at %i',
    (eastEndX) => {
      expect(bodySidesOf(teePorch(eastEndX))).toEqual(teeBodies(eastEndX))
    },
  )

  it.each([7999, 8000, 8001])(
    'are the same three bodies from every start corner, with the east end at %i, where the longer stretch used to change',
    (eastEndX) => {
      for (const porch of storedFromEveryCorner(teePorch(eastEndX))) {
        expect(bodySidesOf(porch)).toEqual(teeBodies(eastEndX))
      }
    },
  )
})

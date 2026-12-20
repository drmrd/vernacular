import { describe, expect, it } from 'vitest'
import { teePorch } from './porch-inside-corner-samples-test-support'
import { bodySidesOf, storedFromEveryCorner } from './porch-roof-body-sides-test-support'
import { teeBodies } from './porch-tee-bodies-test-support'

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

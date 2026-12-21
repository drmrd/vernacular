import { describe, expect, it } from 'vitest'
import type { Roof } from '../model/roof'
import { bayAndArmPorch, entryBayPorch } from './porch-inside-corner-samples-test-support'
import {
  extentOfBody,
  sideBetween,
  storedFromEveryCorner,
} from './porch-roof-body-sides-test-support'
import { porchRoofBodies } from './porch-roof-bodies'

const BAY_STARTS_AROUND_THE_TIE_MM = [2900, 3100]

function bodyWithExtent(bodies: readonly Roof[], extent: number[]): Roof {
  const found = bodies.find((body) => extentOfBody(body).join() === extent.join())
  if (found === undefined) throw new Error(`no roof body with the extent ${extent.join()}`)
  return found
}

describe('the id of the slope along the front of a porch with an entry bay', () => {
  it.each(storedFromEveryCorner(entryBayPorch()).map((porch, shift) => [shift, porch] as const))(
    'is front-west, the first front edge counterclockwise, when the outline is stored from corner %i',
    (_shift, porch) => {
      const bodies = porchRoofBodies(porch)
      const strip = bodyWithExtent(bodies, [0, -2000, 8000, 0])

      expect(sideBetween(strip, { x: 0, y: -2000 }, { x: 8000, y: -2000 })).toEqual({
        id: 'front-west',
        kind: 'eave',
      })
      const ids = bodies.flatMap((body) => body.outline.map((edge) => edge.id))
      expect(ids).not.toContain('front-east')
    },
  )
})

describe('the id of one slope under two bodies, when the bay moves along the front', () => {
  it.each(BAY_STARTS_AROUND_THE_TIE_MM)(
    'is front-west on the strip and on the side arm with the bay starting at %i',
    (bayStart) => {
      const bodies = porchRoofBodies(bayAndArmPorch(bayStart))

      const strip = bodyWithExtent(bodies, [0, 0, 8000, 2000])
      const arm = bodyWithExtent(bodies, [6000, 0, 8000, 6000])
      expect(sideBetween(strip, { x: 0, y: 0 }, { x: 8000, y: 0 })?.id).toBe('front-west')
      expect(sideBetween(arm, { x: 6000, y: 0 }, { x: 8000, y: 0 })?.id).toBe('front-west')
    },
  )
})

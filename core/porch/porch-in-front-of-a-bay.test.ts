import { describe, expect, it } from 'vitest'
import { HOUSE_FLOOR_ID, houseFloor, houseProject, southBay } from '../bay/bay-house-test-support'
import { sampleBoxBay } from '../bay/bay-test-support'
import type { Bay } from '../model/bay'
import type { Point } from '../model/types'
import { porchPlacement } from './porch-placement'

/** A porch on the outer face of the south wall, y = -75, across the whole bay and 2400 deep. */
const ACROSS_THE_BAY: Point[] = [
  { x: 1000, y: -75 },
  { x: 7000, y: -75 },
  { x: 7000, y: -2475 },
  { x: 1000, y: -2475 },
]

function outlineWith(bays: readonly Bay[], corners: readonly Point[] = ACROSS_THE_BAY) {
  const project = houseProject(houseFloor(bays))
  const placement = porchPlacement(project, HOUSE_FLOOR_ID, corners)
  if ('refusal' in placement) return placement.refusal
  return placement.porch.outline.map(({ start, kind }) => ({ start, kind }))
}

describe('a porch drawn across a bay', () => {
  it.each<[string, Bay]>([
    ['a canted bay', southBay()],
    ['a box bay', sampleBoxBay({ side: 'negative' })],
  ])('is placed in front of %s as it is on the wall with no bay', (_, bay) => {
    const outline = outlineWith([bay])

    expect(outline).toHaveLength(4)
    expect(outline).toEqual(outlineWith([]))
  })

  it('is cut at the outer face of the wall, as with no bay, when it reaches into the room behind', () => {
    const intoTheRoom = ACROSS_THE_BAY.map(({ x, y }) => ({ x, y: y === -75 ? 1000 : y }))

    const outline = outlineWith([southBay()], intoTheRoom)

    expect(outline).toEqual(outlineWith([], intoTheRoom))
    expect(outline).toHaveLength(4)
    expect(Array.isArray(outline) && outline.every(({ start }) => start.y <= -75)).toBe(true)
  })
})

import { describe, expect, it } from 'vitest'

import { WIDE_ROOM, rectangleWalls, stackAt } from '../../core/scene/room-cut-test-support'
import { roomWith } from './room-cut-test-support'
import { sideFacesAround } from './room-side-face-test-support'
import { deep } from './room-slab-band-test-support'

// A room that stands inside another has a slab of its own in the hole of the outer room. A side
// face on that hole, which a chimney cut elsewhere in the outer room would add, lies inside the
// inner slab.

const COURT_MIN = { x: 2000, y: 1000 }
const COURT_SIZE = { width: 2000, depth: 2000 }
// Out to the outer faces of the court's walls, where the slab of the outer room ends.
const AROUND_THE_COURT = { center: { x: 3000, y: 2000 }, half: 1057 }
const STACK = { x: 1000, y: 3000 }
const AROUND_THE_STACK = { center: STACK, half: 305 }
const SIDES_OF_A_SQUARE = 4

const room = roomWith(WIDE_ROOM, [stackAt(STACK)], rectangleWalls('court', COURT_MIN, COURT_SIZE))

describe('the slab of a cut room around an inner room, over a story below', () => {
  it('has no side face along the outline of the inner room', () => {
    expect(room.holes).toHaveLength(1)
    expect(sideFacesAround(deep(room), AROUND_THE_COURT)).toEqual([])
  })

  it('keeps the walls of the hole that the chimney cuts', () => {
    expect(sideFacesAround(deep(room), AROUND_THE_STACK)).toHaveLength(SIDES_OF_A_SQUARE)
  })
})

describe('the lowest slab of a cut room around an inner room', () => {
  it('keeps the side faces along the outline of the inner room', () => {
    expect(sideFacesAround(room, AROUND_THE_COURT)).toHaveLength(SIDES_OF_A_SQUARE)
  })
})

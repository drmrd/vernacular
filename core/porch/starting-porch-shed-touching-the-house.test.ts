import { describe, expect, it } from 'vitest'
import type { Point, Wall } from '../model/types'
import { wall } from './porch-story-test-support'
import { acceptedPorch } from './porch-rules'
import { startingPorch } from './starting-porch'

/**
 * An L-shaped alcove in the house, as an L of six corners, counterclockwise: the mouth is the south
 * side from (0, 0) to (6000, 0), and the faces of the house run along the five other sides, the
 * inside corner of the L at (2000, 2000). The only open edge of a porch that fills the alcove meets
 * an attached edge at each end.
 */
const ALCOVE: Point[] = [
  { x: 0, y: 0 },
  { x: 6000, y: 0 },
  { x: 6000, y: 2000 },
  { x: 2000, y: 2000 },
  { x: 2000, y: 6000 },
  { x: 0, y: 6000 },
]

/** Walls whose outer faces lie on the five sides of the alcove that are not its mouth. */
function alcoveWalls(): Wall[] {
  return [
    wall('east', { x: 6100, y: 0 }, { x: 6100, y: 2000 }),
    wall('north-east', { x: 6100, y: 2100 }, { x: 2100, y: 2100 }),
    wall('north-middle', { x: 2100, y: 2100 }, { x: 2100, y: 6000 }),
    wall('north', { x: 2100, y: 6100 }, { x: 0, y: 6100 }),
    wall('west', { x: -100, y: 6000 }, { x: -100, y: 0 }),
  ]
}

function shedInTheAlcove() {
  return startingPorch({
    id: 'porch',
    corners: ALCOVE,
    walls: alcoveWalls(),
    period: 'contemporary',
  })
}

describe('startingPorch with a shed roof where every open edge touches the house', () => {
  it('attaches the five sides on the house and leaves only the mouth open', () => {
    const porch = shedInTheAlcove()

    expect(porch.outline.filter((edge) => edge.kind === 'open')).toHaveLength(1)
    expect(porch.outline.filter((edge) => edge.kind === 'attached')).toHaveLength(5)
  })

  it('gives the open edge an eave, not a gable', () => {
    const open = shedInTheAlcove().outline.find((edge) => edge.kind === 'open')

    expect(open?.roofEdge).toBe('eave')
  })

  it('gives a roof that the porch rules accept', () => {
    expect(acceptedPorch(shedInTheAlcove())).toBeDefined()
  })
})

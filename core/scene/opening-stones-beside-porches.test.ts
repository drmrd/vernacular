import { describe, expect, it } from 'vitest'
import { houseProject } from '../bay/bay-house-test-support'
import type { Porch } from '../model/porch'
import type { Roof } from '../model/roof'
import type { Opening } from '../model/types'
import { PORCH_GUTTER, withPorchGutters } from '../porch/porch-gutter-samples-test-support'
import { openingStoneStatesOfGraph } from './opening-stones'
import { graphOf, stateOf, stoneStory, windowWith } from './opening-stones-test-support'
import { frontPorch, houseRoof, houseWithPorch } from './walls-beside-porches-test-support'

/** The part, the least height, and the greatest height of each stone of the window. */
function stonesOf(window: Opening, porch: Porch, roofs: Roof[] = []) {
  const graph = graphOf(houseProject(houseWithPorch(porch, { openings: [window], roofs })))
  const { stones } = stateOf(openingStoneStatesOfGraph(graph, stoneStory()))
  return stones.map(({ part, up }) => [part, up.min, Number(up.max.toFixed(1))])
}

function guttered(plateHeight?: number): Porch {
  const porch = plateHeight === undefined ? frontPorch() : frontPorch({ plateHeight })
  return withPorchGutters(porch, { south: PORCH_GUTTER, east: PORCH_GUTTER })
}

const SILL = ['sill', 765, 900]
const WHOLE_LINTEL = ['lintel', 2100, 2303]

// The garden wall runs out from the house under the porch, whose trough lies from 2225 to 2375 out.
describe('the stones of a window in a garden wall under the eave of a porch', () => {
  const underTheTrough = windowWith({ hostWallId: 'garden', position: 2300 })

  it('end at the floor of the trough', () => {
    expect(stonesOf(underTheTrough, guttered())).toEqual([SILL, ['lintel', 2100, 2225]])
  })

  it('have no lintel where the trough lies lower than its bottom', () => {
    // A plate at 2160 puts the floor of the trough at 1985.
    expect(stonesOf(underTheTrough, guttered(2160))).toEqual([SILL])
  })

  it('stand whole under the roofing where the eave has no trough', () => {
    expect(stonesOf(underTheTrough, frontPorch())).toEqual([SILL, WHOLE_LINTEL])
  })

  it('stand whole beside the trough', () => {
    const nearTheHouse = windowWith({ hostWallId: 'garden', position: 1000 })

    expect(stonesOf(nearTheHouse, guttered())).toEqual([SILL, WHOLE_LINTEL])
  })
})

// The porch reaches from x 1000 to 5000, and its eaves stand out 300 more. A trough runs along the
// east one, over the south wall and into the house roof.
describe('the stones of a window in a house wall that the house roof cuts', () => {
  const houseRoofs = [houseRoof(2300)]

  it('stand whole behind the porch, whose roof hides the house roof', () => {
    expect(stonesOf(windowWith({ position: 3000 }), guttered(), houseRoofs)).toEqual([
      SILL,
      WHOLE_LINTEL,
    ])
  })

  it('end at the floor of the trough that runs on over the wall', () => {
    const underTheTrough = windowWith({ position: 5100 })

    expect(stonesOf(underTheTrough, guttered(), houseRoofs)).toEqual([SILL, ['lintel', 2100, 2225]])
  })

  it('end under the house roof beside the porch', () => {
    const inTheOpen = windowWith({ position: 6500 })

    expect(stonesOf(inTheOpen, guttered(), houseRoofs)).toEqual([SILL, ['lintel', 2100, 2290]])
  })

  it('stand whole behind a porch that ends against a wall under no other roof', () => {
    expect(stonesOf(windowWith({ position: 3000 }), guttered())).toEqual([SILL, WHOLE_LINTEL])
  })
})

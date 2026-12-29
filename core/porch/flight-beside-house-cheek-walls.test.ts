import { describe, expect, it } from 'vitest'
import { southBay } from '../bay/bay-house-test-support'
import type { PorchSteps } from '../model/porch'
import { settledFlight, solidMetByFlight } from './flight-beside-house'
import {
  BESIDE,
  block,
  cheekWalls,
  contextOf,
  contextWith,
  flight,
  house,
  porchOf,
  SIDE_STEPS,
} from './flight-beside-house-test-support'
import { DEFAULT_PORCH_CHEEK_WALLS } from './porch-cheek-walls'

const LEVEL = cheekWalls('level', 300)

/** The treads pass under the bay on brackets: the highest one ends below its bottom at -250. */
function underAHangingBay(changes: Partial<PorchSteps>) {
  const asked = flight('east', 1400, changes)
  const porch = porchOf(BESIDE, [asked], 100)
  const context = contextOf(house([southBay({ support: 'bracket' })], -1500))
  return { porch, asked, context }
}

describe('the cheek walls of a flight beside a bay on brackets', () => {
  it.each(['stone', 'masonry'])('run into it when level, on a %s flight', (material) => {
    const { porch, asked, context } = underAHangingBay({ material, cheekWalls: LEVEL })

    const settled = settledFlight(porch, asked, context)

    expect(solidMetByFlight(porch, asked, context)?.id).toBe('bay-1')
    expect(settled.met?.id).toBe('bay-1')
    expect(settled.flight).toEqual({ ...asked, position: expect.closeTo(800, 2) as number })
  })

  it.each<[string, Partial<PorchSteps>]>([
    ['a stone flight has none', { material: 'stone' }],
    ['a wood flight stores them', { material: 'wood', cheekWalls: LEVEL }],
    [
      'they slope down below its bottom',
      { material: 'stone', cheekWalls: DEFAULT_PORCH_CHEEK_WALLS },
    ],
  ])('leave the flight where it is when %s', (_, changes) => {
    const { porch, asked, context } = underAHangingBay(changes)

    expect(solidMetByFlight(porch, asked, context)).toBeUndefined()
    expect(settledFlight(porch, asked, context).flight).toBe(asked)
  })
})

describe('how much of a solid a flight may share', () => {
  // The flight of `SIDE_STEPS` covers x 2000 to 3120 and y -1275 to -75. Its highest tread is -220.
  it.each([
    { label: 'the width', reach: 1, solid: block([2500, 3000, -1800, -1274]), met: false },
    { label: 'the width', reach: 1.1, solid: block([2500, 3000, -1800, -1273.9]), met: true },
    { label: 'the run', reach: 1, solid: block([3119, 3600, -700, -500]), met: false },
    { label: 'the run', reach: 1.1, solid: block([3118.9, 3600, -700, -500]), met: true },
    {
      label: 'the height',
      reach: 1,
      solid: block([2100, 2200, -700, -500], { bottom: -221 }),
      met: false,
    },
    {
      label: 'the height',
      reach: 1.1,
      solid: block([2100, 2200, -700, -500], { bottom: -221.1 }),
      met: true,
    },
  ])('counts a solid $reach mm into $label as met: $met', ({ solid, met }) => {
    const porch = porchOf(BESIDE, [SIDE_STEPS])

    const found = solidMetByFlight(porch, SIDE_STEPS, contextWith(solid))

    expect(found).toBe(met ? solid : undefined)
  })

  const OVER_THE_RUN = [1500, 3500, -1500, -300] as const

  it.each([
    { top: -900, met: false },
    { top: -1200, met: false },
    { top: -800, met: true },
  ])('counts a solid that ends at $top over a grade of -900 as met: $met', ({ top, met }) => {
    const solid = block(OVER_THE_RUN, { top })

    const found = solidMetByFlight(porchOf(BESIDE), SIDE_STEPS, contextWith(solid))

    expect(found).toBe(met ? solid : undefined)
  })

  it('finds nothing for a flight with no treads', () => {
    const context = { ...contextWith(block(OVER_THE_RUN)), gradeElevation: -50 }

    const settled = settledFlight(porchOf(BESIDE), SIDE_STEPS, context)

    expect(settled.flight).toBe(SIDE_STEPS)
    expect(solidMetByFlight(porchOf(BESIDE), SIDE_STEPS, context)).toBeUndefined()
  })

  const WALL = block(OVER_THE_RUN, { kind: 'wall', id: 'wall' })
  const CHIMNEY = block(OVER_THE_RUN, { kind: 'chimney', id: 'chimney' })
  const BAY = block(OVER_THE_RUN, { kind: 'bay', id: 'bay' })

  it.each([
    { label: 'the bay', solids: [WALL, CHIMNEY, BAY], named: BAY },
    { label: 'the chimney, with no bay', solids: [WALL, CHIMNEY], named: CHIMNEY },
  ])('names $label when the flight meets several solids', ({ solids, named }) => {
    const context = contextWith(...solids)

    expect(solidMetByFlight(porchOf(BESIDE), SIDE_STEPS, context)).toBe(named)
    expect(settledFlight(porchOf(BESIDE), SIDE_STEPS, context).met).toBe(named)
  })
})

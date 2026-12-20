import { describe, expect, it } from 'vitest'
import type { Porch } from '../model/porch'
import type { Roof } from '../model/roof'
import { createPorch } from '../porch/create-porch'
import { roofOfCorners } from '../roof/joined-roof-samples-test-support'
import { straightPorch, withoutPlateHeight } from '../roof/porch-run-on-test-support'
import { projectOf } from './porch-reuse-test-support'
import { roofAreaAbove, roofsOf } from './roof-cover-from-above-test-support'

const PORCH_ROOF = { pitch: 0.25, overhang: 200 }
const RANGE_PLATE_MM = 3000
const RANGE_PITCH = 1

function hipRoof(id: string, from: [number, number], to: [number, number]): Roof {
  return roofOfCorners(id, [
    { point: { x: from[0], y: from[1] }, kind: 'eave' },
    { point: { x: to[0], y: from[1] }, kind: 'eave' },
    { point: { x: to[0], y: to[1] }, kind: 'eave' },
    { point: { x: from[0], y: to[1] }, kind: 'eave' },
  ])
}

/**
 * Two hip wings along y = 0, from x = 0 to 3000 and from 7000 to 10000, with a hip range across
 * their backs from y = 1000, which is higher and steeper. Between the wings a court 4000 wide and
 * 1000 deep lies open to the sky. The eaves of the three roofs reach 400 into it, so the open sky
 * is the rectangle from x = 3400 to 6600 and from y = 0 to 600.
 */
function wingsAndRange(): Roof[] {
  const range = hipRoof('roof-range', [0, 1000], [10000, 8000])
  return [
    hipRoof('roof-west-wing', [0, 0], [3000, 6000]),
    hipRoof('roof-east-wing', [7000, 0], [10000, 6000]),
    { ...range, plateHeight: RANGE_PLATE_MM, pitch: RANGE_PITCH },
  ]
}

const OPEN_SKY = { west: 3400, south: 0, east: 6600, north: 600 }
const NAMED_POINT = { west: 4950, south: 250, east: 5050, north: 350 }

function straightPorchAlongTheCourt(): Porch {
  return { ...withoutPlateHeight(straightPorch(0, 10000)), roof: PORCH_ROOF }
}

/** An L: the straight porch with an arm 2000 wide that runs 4000 further out at its west end. */
function lShapedPorchAlongTheCourt(): Porch {
  const corners = [
    { id: 'west-end', x: 0, y: -6000 },
    { id: 'arm-end', x: 2000, y: -6000 },
    { id: 'arm-side', x: 2000, y: -2000 },
    { id: 'front', x: 10000, y: -2000 },
    { id: 'east-end', x: 10000, y: 0, attached: true },
    { id: 'wall', x: 0, y: 0 },
  ]
  return createPorch({
    id: 'porch-l-shaped',
    edges: corners.map(({ id, x, y, attached }) => ({
      id,
      start: { x, y },
      kind: attached === undefined ? 'open' : 'attached',
    })),
    deckDrop: 450,
    roof: PORCH_ROOF,
  })
}

/**
 * The run-on of a porch ends where its slope meets the house roof, so it needs a roof of the floor
 * under its whole far side. A court between the wings is open sky there, so the porch roof must not
 * run on over it.
 */
describe.each([
  ['straight porch', straightPorchAlongTheCourt],
  ['L-shaped porch', lShapedPorchAlongTheCourt],
])('the roofs of a %s along the wall of a house with a court between its wings', (_name, porch) => {
  const roofs = () => roofsOf(projectOf(wingsAndRange(), [porch()]))

  it('leave the court open to the sky at its middle', () => {
    expect(roofs()).toHaveLength(4)

    expect(roofAreaAbove(roofs(), NAMED_POINT)).toBe(0)
  })

  it('leave the whole court open to the sky', () => {
    expect(roofAreaAbove(roofs(), OPEN_SKY)).toBe(0)
  })
})

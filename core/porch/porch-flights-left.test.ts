import { describe, expect, it } from 'vitest'
import type { PorchEdge } from '../model/porch'
import { flightsLeftBy } from './porch-flights-left'
import { flightPlace, flightPlaces, foldedBayPorch } from './porch-folded-bay-test-support'

describe('flightsLeftBy', () => {
  it('drops a flight whose place is on an attached side of the new outline', () => {
    const porch = foldedBayPorch()
    const outline: PorchEdge[] = porch.outline.map((edge) =>
      edge.id === 'bay-west' ? { ...edge, kind: 'attached' } : edge,
    )

    const steps = flightsLeftBy(porch, outline)

    expect(flightPlaces({ ...porch, outline, steps })).toEqual([
      flightPlace('bay-front-steps', { x: 4500, y: -4400 }),
      flightPlace('east-front-steps', { x: 8000, y: -2400 }),
      flightPlace('west-front-steps', { x: 1500, y: -2400 }),
    ])
  })
})

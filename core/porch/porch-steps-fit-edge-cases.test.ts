import { describe, expect, it } from 'vitest'
import { samplePorch } from './porch-samples-test-support'
import { stepsFittedTo } from './porch-steps-fit'
import { onlyFlight, rotatedPorchWithFlightAt } from './porch-steps-test-support'

const STORED_POSITION_MM = 3000

describe('stepsFittedTo when the stored flight edge has no length', () => {
  it('keeps the stored position of a flight on an edge the outline edit gives length', () => {
    const repaired = samplePorch()
    const [south, east, ...rest] = repaired.outline
    if (south === undefined || east === undefined) throw new Error('Expected the sample edges')
    const collapsed = [south, { ...east, start: south.start }, ...rest].map((edge) =>
      edge.id === 'north' ? { ...edge, start: { x: 6000, y: 2400 } } : edge,
    )
    const stored = { ...repaired, outline: collapsed }

    const flight = onlyFlight(stepsFittedTo(stored, repaired.outline))

    expect(flight.position).toBe(STORED_POSITION_MM)
  })
})

describe('stepsFittedTo when a rotated outline does not change', () => {
  const cases = [
    { degrees: 55, position: 3217 },
    { degrees: 301, position: 3070 },
    { degrees: 17, position: 3100 },
    { degrees: 41, position: 2900 },
    { degrees: 73, position: 3333 },
    { degrees: 123, position: 2600 },
  ]

  it.each(cases)(
    'returns the stored steps array itself at $degrees degrees with the flight at $position',
    ({ degrees, position }) => {
      const porch = rotatedPorchWithFlightAt(samplePorch(), degrees, position)

      expect(stepsFittedTo(porch, porch.outline)).toBe(porch.steps)
    },
  )
})

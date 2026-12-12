import { describe, expect, it } from 'vitest'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { Porch } from '../model/porch'
import { samplePorch } from './porch-samples-test-support'
import { stepsFittedTo } from './porch-steps-fit'
import {
  onlyFlight,
  outlineWithWestSideAt,
  rotatedPorchWithFlightAt,
} from './porch-steps-test-support'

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

function porchStoredWithSouthEdgeRunningNorth(length: number): Porch {
  const sample = samplePorch()
  const outline = sample.outline.map((edge) =>
    edge.id === 'east' ? { ...edge, start: { x: 0, y: length } } : edge,
  )
  return { ...sample, outline }
}

describe('stepsFittedTo when the stored flight edge is as short as the length tolerance', () => {
  const cases = [
    { name: 'shorter than', length: LENGTH_TOLERANCE_MM / 2 },
    { name: 'exactly', length: LENGTH_TOLERANCE_MM },
  ]

  it.each(cases)(
    'keeps the stored position when the stored edge is $name the tolerance and points elsewhere',
    ({ length }) => {
      const stored = porchStoredWithSouthEdgeRunningNorth(length)

      const flight = onlyFlight(stepsFittedTo(stored, samplePorch().outline))

      expect(flight.position).toBe(STORED_POSITION_MM)
    },
  )
})

describe('stepsFittedTo when the edge start moves by exactly the length tolerance', () => {
  // A tiny flight near the edge start keeps the shifted position exactly representable.
  const TINY_POSITION_MM = 0.0005

  it('keeps the stored position, since only a larger drift counts', () => {
    const sample = samplePorch()
    const flight = { ...onlyFlight(sample.steps), position: TINY_POSITION_MM, width: 0.0005 }
    const stored = { ...sample, steps: [flight] }
    const outline = outlineWithWestSideAt(sample, -LENGTH_TOLERANCE_MM)

    const fitted = onlyFlight(stepsFittedTo(stored, outline))

    expect(fitted.position).toBe(TINY_POSITION_MM)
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

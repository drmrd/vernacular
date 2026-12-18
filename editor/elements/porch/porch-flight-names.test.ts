import { describe, it, expect } from 'vitest'
import {
  porchWithFlightsOnTwoSides,
  porchWithTwoFlightsOnOneSide,
  sampleFlight,
  samplePorch,
} from '../../../core/porch/porch-samples-test-support'
import { porchFlightNames } from './porch-flight-names'

const HALF_TURN_RADIANS = Math.PI

describe('porchFlightNames', () => {
  it('names a flight by the side its edge faces', () => {
    const names = porchFlightNames(samplePorch())

    expect(names.get('front-steps')).toBe('South steps')
  })

  it('numbers the flights that share a side, by their position along the edge', () => {
    const names = porchFlightNames(porchWithTwoFlightsOnOneSide())

    expect(names.get('near-steps')).toBe('South steps 1')
    expect(names.get('far-steps')).toBe('South steps 2')
  })

  it('leaves a flight alone on its side without a number', () => {
    const names = porchFlightNames(porchWithFlightsOnTwoSides())

    expect(names.get('front-steps')).toBe('South steps')
    expect(names.get('side-steps')).toBe('East steps')
  })

  it('turns the names with the north bearing', () => {
    const names = porchFlightNames(samplePorch(), HALF_TURN_RADIANS)

    expect(names.get('front-steps')).toBe('North steps')
  })

  it('gives no name for a flight whose edge the outline does not have', () => {
    const porch = samplePorch({
      steps: [...samplePorch().steps, sampleFlight('lost-steps', 'missing-edge', 1200)],
    })

    const names = porchFlightNames(porch)

    expect(names.has('lost-steps')).toBe(false)
    expect(names.get('front-steps')).toBe('South steps')
  })
})

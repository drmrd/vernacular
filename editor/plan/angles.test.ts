import { describe, expect, it } from 'vitest'
import { DEG_TO_RAD, DEGREES_PER_TURN, storedDegrees, wholeBearing } from './angles'

const WHOLE_DEGREES = Array.from({ length: DEGREES_PER_TURN }, (_, degrees) => degrees)

describe('storedDegrees', () => {
  it('gives back each whole degree of a turn exactly after the trip through radians', () => {
    const stored = WHOLE_DEGREES.map((degrees) => storedDegrees(degrees * DEG_TO_RAD))

    expect(stored).toEqual(WHOLE_DEGREES)
  })

  it.each([0.01, 359.99])('gives back %s degrees exactly', (degrees) => {
    expect(storedDegrees(degrees * DEG_TO_RAD)).toBe(degrees)
  })
})

describe('wholeBearing', () => {
  it.each([
    [0, 0],
    [-0, 0],
    [44.6, 45],
    [90, 90],
    [359.4, 359],
    [359.5, 0],
    [360, 0],
  ])('reads a bearing of %s degrees as %s', (bearing, whole) => {
    expect(wholeBearing(bearing)).toBe(whole)
  })
})

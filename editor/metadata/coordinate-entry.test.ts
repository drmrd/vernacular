import { describe, expect, it } from 'vitest'
import { COORDINATE_HINT, parseCoordinate } from './coordinate-entry'

describe('parseCoordinate', () => {
  it.each([
    ['41.5', 41.5],
    ['-87.6', -87.6],
    ['.5', 0.5],
    ['-.5', -0.5],
    [' 41 ', 41],
    ['41.', 41],
  ])('reads %j as %d degrees', (text, degrees) => {
    expect(parseCoordinate(text)).toBe(degrees)
  })

  it.each(['', '-', '.', '4 1', '41N', '1e3'])('reads no degrees in %j', (text) => {
    expect(parseCoordinate(text)).toBeUndefined()
  })
})

describe('COORDINATE_HINT', () => {
  it('says how to type a coordinate and which directions are negative', () => {
    expect(COORDINATE_HINT).toBe(
      'Enter degrees as a number, such as 41.5. South and west are negative.',
    )
  })
})

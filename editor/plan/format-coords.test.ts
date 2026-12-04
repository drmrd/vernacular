import { describe, it, expect } from 'vitest'
import {
  DEFAULT_IMPERIAL_PREFERENCES,
  DEFAULT_METRIC_PREFERENCES,
  feetToMillimeters,
} from '../../core'
import { coordinateCells, formatCoords } from './format-coords'

describe('formatCoords', () => {
  it('formats the world point as an x, y pair in metric', () => {
    expect(formatCoords({ x: 1000, y: 2000 }, DEFAULT_METRIC_PREFERENCES)).toBe('1.00 m, 2.00 m')
  })

  it('formats the pair in feet and inches for an imperial project', () => {
    const point = { x: feetToMillimeters(3), y: feetToMillimeters(4) }

    expect(formatCoords(point, DEFAULT_IMPERIAL_PREFERENCES)).toBe("3', 4'")
  })
})

describe('coordinateCells', () => {
  it('splits each axis into a sign and a magnitude', () => {
    const cells = coordinateCells({ x: -1000, y: 2000 }, DEFAULT_METRIC_PREFERENCES)

    expect(cells).toEqual({
      x: { sign: '\u2212', magnitude: '1.00 m' },
      y: { sign: '', magnitude: '2.00 m' },
    })
  })

  it('shows no sign for a negative value whose magnitude rounds to zero', () => {
    const cells = coordinateCells({ x: -0.3, y: 0 }, DEFAULT_METRIC_PREFERENCES)

    expect(cells.x).toEqual({ sign: '', magnitude: '0 mm' })
  })
})

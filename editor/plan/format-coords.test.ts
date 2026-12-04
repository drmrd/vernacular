import { describe, it, expect } from 'vitest'
import {
  DEFAULT_IMPERIAL_PREFERENCES,
  DEFAULT_METRIC_PREFERENCES,
  feetToMillimeters,
  type UnitPreferences,
} from '../../core'
import { coordinateCells, coordinateReserve, formatCoords } from './format-coords'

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

describe('coordinateReserve', () => {
  it('reserves the rounding edge of each adaptive form in metric', () => {
    expect(coordinateReserve(DEFAULT_METRIC_PREFERENCES)).toEqual([
      '1000.00 m',
      '100.0 cm',
      '100 mm',
    ])
  })

  it('reserves the reading of 1000 feet less one precision step in imperial', () => {
    expect(coordinateReserve(DEFAULT_IMPERIAL_PREFERENCES)).toEqual(['999\'11 7/8"'])
  })

  const MILLIMETERS_PER_INCH = 25.4
  const EIGHTH_INCH_MM = MILLIMETERS_PER_INCH / 8
  const SWEEP_START_MM = 0.1
  const SWEEP_GROWTH = 1.37
  const metricBoundMm = 1_000_000
  const imperialBoundMm = feetToMillimeters(1000)

  function unitSymbol(magnitude: string): string {
    return /[a-z]+$/.exec(magnitude)?.[0] ?? 'feet-and-inches'
  }

  function sweepBelow(boundMm: number, stepMm: number): number[] {
    const values: number[] = []
    for (let mm = SWEEP_START_MM; mm < boundMm - stepMm; mm *= SWEEP_GROWTH) values.push(mm)
    values.push(boundMm - stepMm)
    return values
  }

  interface SweepCase {
    readonly preferences: UnitPreferences
    readonly boundMm: number
    readonly stepMm: number
  }

  const METRIC_STEP_MM = 10

  it.each<[string, SweepCase]>([
    [
      'metric',
      { preferences: DEFAULT_METRIC_PREFERENCES, boundMm: metricBoundMm, stepMm: METRIC_STEP_MM },
    ],
    [
      'imperial',
      {
        preferences: DEFAULT_IMPERIAL_PREFERENCES,
        boundMm: imperialBoundMm,
        stepMm: EIGHTH_INCH_MM,
      },
    ],
  ])('covers every %s magnitude below the bound with a reserve of the same unit', (_, sweep) => {
    const { preferences, boundMm, stepMm } = sweep
    const reserve = coordinateReserve(preferences)
    const tooWide = sweepBelow(boundMm, stepMm).flatMap((mm) => {
      const { magnitude } = coordinateCells({ x: -mm, y: mm }, preferences).x
      const widest = Math.max(
        ...reserve.filter((r) => unitSymbol(r) === unitSymbol(magnitude)).map((r) => r.length),
      )
      return magnitude.length <= widest ? [] : [magnitude]
    })

    expect(tooWide).toEqual([])
  })

  const IMPERIAL_ROUNDS_UP_TO_BOUND_MM = imperialBoundMm - 0.1

  it.each<[string, number, UnitPreferences]>([
    ['metric millimeters', 99.5, DEFAULT_METRIC_PREFERENCES],
    ['metric millimeters', 99.99, DEFAULT_METRIC_PREFERENCES],
    ['metric centimeters', 999.5, DEFAULT_METRIC_PREFERENCES],
    ['metric centimeters', 999.99, DEFAULT_METRIC_PREFERENCES],
    ['metric meters', 999_995, DEFAULT_METRIC_PREFERENCES],
    ['metric meters', 999_999.99, DEFAULT_METRIC_PREFERENCES],
    ['imperial feet and inches', IMPERIAL_ROUNDS_UP_TO_BOUND_MM, DEFAULT_IMPERIAL_PREFERENCES],
  ])(
    'covers a %s magnitude that rounds up to the next form threshold (%f mm)',
    (_, mm, preferences) => {
      const { magnitude } = coordinateCells({ x: mm, y: 0 }, preferences).x
      const widest = Math.max(
        ...coordinateReserve(preferences)
          .filter((r) => unitSymbol(r) === unitSymbol(magnitude))
          .map((r) => r.length),
      )

      expect(magnitude.length).toBeLessThanOrEqual(widest)
    },
  )
})

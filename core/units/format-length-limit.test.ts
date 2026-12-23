import { describe, expect, it } from 'vitest'
import { formatLengthLimit } from './format-adaptive-length'
import { DEFAULT_IMPERIAL_PREFERENCES, DEFAULT_METRIC_PREFERENCES } from './preferences'

const DECIMAL_INCHES = {
  ...DEFAULT_IMPERIAL_PREFERENCES,
  imperialLengthPrecision: { kind: 'decimal-places', places: 1 },
} as const

describe('formatLengthLimit', () => {
  it.each([
    [1239.9, '1.23 m'],
    [1230, '1.23 m'],
    [905.9, '90.5 cm'],
    [80.9, '80 mm'],
  ])('rounds %s mm down to a metric reading of %s', (limitMm, reading) => {
    expect(formatLengthLimit(limitMm, DEFAULT_METRIC_PREFERENCES)).toBe(reading)
  })

  it.each([
    {
      step: 'an eighth of an inch',
      preferences: DEFAULT_IMPERIAL_PREFERENCES,
      limitMm: 1006,
      reading: `3'3 1/2"`,
    },
    {
      step: 'a tenth of an inch',
      preferences: DECIMAL_INCHES,
      limitMm: 1015,
      reading: `3'3.9"`,
    },
  ])('rounds down to $step', ({ preferences, limitMm, reading }) => {
    expect(formatLengthLimit(limitMm, preferences)).toBe(reading)
  })

  it('keeps a limit that rounding noise leaves just short of a reading', () => {
    expect(formatLengthLimit(1000 - 1e-9, DEFAULT_METRIC_PREFERENCES)).toBe('1.00 m')
  })
})

import { describe, expect, it } from 'vitest'
import { MAXIMUM_ROOF_PITCH } from '../../core'
import {
  formatPitch,
  isPitchText,
  parsePitch,
  parsePitchOrLevel,
  pitchHint,
  pitchRangeMessage,
} from './pitch-entry'

describe('formatPitch', () => {
  it('reads a pitch of 0.5 as 6 in an imperial project', () => {
    expect(formatPitch(0.5, 'imperial')).toBe('6')
  })

  it('reads a pitch of 0.5 as 26.6 in a metric project', () => {
    expect(formatPitch(0.5, 'metric')).toBe('26.6')
  })

  it('drops trailing zeros and keeps at most two decimals of a rise', () => {
    expect(formatPitch(0.75, 'imperial')).toBe('9')
    expect(formatPitch(0.3333, 'imperial')).toBe('4')
    expect(formatPitch(0.3, 'imperial')).toBe('3.6')
    expect(formatPitch(0.1234, 'imperial')).toBe('1.48')
  })
})

describe('parsePitch', () => {
  it('parses a rise of 6 as 0.5 and 45 degrees as 1', () => {
    expect(parsePitch('6', 'imperial')).toBeCloseTo(0.5, 10)
    expect(parsePitch('45', 'metric')).toBeCloseTo(1, 10)
  })

  it('gives null for text that is no number, for 0, for a negative value, and for a value above the maximum pitch', () => {
    const aboveMaximumRise = String(MAXIMUM_ROOF_PITCH * 12 + 1)

    expect(parsePitch('steep', 'imperial')).toBeNull()
    expect(parsePitch('', 'imperial')).toBeNull()
    expect(parsePitch('0', 'imperial')).toBeNull()
    expect(parsePitch('-6', 'imperial')).toBeNull()
    expect(parsePitch(aboveMaximumRise, 'imperial')).toBeNull()
    expect(parsePitch('0', 'metric')).toBeNull()
    expect(parsePitch('-45', 'metric')).toBeNull()
    expect(parsePitch('90', 'metric')).toBeNull()
  })

  it('refuses degrees outside the open range above 0 and at most the printed limit, even where the tangent wraps back into range', () => {
    expect(parsePitch('225', 'metric')).toBeNull()
    expect(parsePitch('-135', 'metric')).toBeNull()
    expect(parsePitch('200', 'metric')).toBeNull()
    expect(parsePitch('90', 'metric')).toBeNull()
  })

  it('takes degrees just below the limit and refuses the first step past it', () => {
    expect(parsePitch('78.6', 'metric')).toBeCloseTo(4.959, 3)
    expect(parsePitch('78.8', 'metric')).toBeNull()
    expect(parsePitch('89.9', 'metric')).toBeNull()
  })

  it('accepts the metric limit as the field prints it and commits exactly the maximum pitch', () => {
    const printedLimit = formatPitch(MAXIMUM_ROOF_PITCH, 'metric')

    expect(parsePitch(printedLimit, 'metric')).toBe(MAXIMUM_ROOF_PITCH)
  })

  it('accepts the imperial limit as the field prints it and commits exactly the maximum pitch', () => {
    const printedLimit = formatPitch(MAXIMUM_ROOF_PITCH, 'imperial')

    expect(parsePitch(printedLimit, 'imperial')).toBe(MAXIMUM_ROOF_PITCH)
  })

  it('accepts surrounding whitespace and a trailing zero decimal', () => {
    expect(parsePitch(' 6 ', 'imperial')).toBeCloseTo(0.5, 10)
    expect(parsePitch('6.0', 'imperial')).toBeCloseTo(0.5, 10)
    expect(parsePitch(' 45.0 ', 'metric')).toBeCloseTo(1, 10)
  })

  it('refuses hexadecimal, exponent, and comma-decimal text, as the length fields do', () => {
    expect(parsePitch('0x10', 'imperial')).toBeNull()
    expect(parsePitch('1e1', 'imperial')).toBeNull()
    expect(parsePitch('6,5', 'imperial')).toBeNull()
    expect(parsePitch('0x10', 'metric')).toBeNull()
    expect(parsePitch('1e1', 'metric')).toBeNull()
    expect(parsePitch('6,5', 'metric')).toBeNull()
  })
})

describe('pitchRangeMessage and parsePitch together', () => {
  it('accepts the metric limit that the range message names', () => {
    const named = /(\d+(?:\.\d+)?) degrees/.exec(pitchRangeMessage('metric'))

    expect(named).not.toBeNull()
    expect(parsePitch(named?.[1] ?? '', 'metric')).toBe(MAXIMUM_ROOF_PITCH)
  })
})

describe('pitchRangeMessage', () => {
  it('names the range in the unit of the project', () => {
    expect(pitchRangeMessage('imperial')).toContain(`${MAXIMUM_ROOF_PITCH * 12} in 12`)
    expect(pitchRangeMessage('metric')).toContain('78.7')
    expect(pitchRangeMessage('metric')).toContain('degrees')
  })
})

describe('a pitch that starts with its point', () => {
  it('reads .5 as a rise of a half, and .0 as level where a level plane is taken', () => {
    expect(parsePitch('.5', 'imperial')).toBeCloseTo(0.5 / 12, 10)
    expect(parsePitchOrLevel('.0', 'imperial')).toBe(0)
  })

  it('counts .5 as a pitch, and neither a lone point nor a trailing one', () => {
    expect(isPitchText('.5')).toBe(true)
    expect(isPitchText('.')).toBe(false)
    expect(isPitchText('6.')).toBe(false)
  })
})

const BOTH_UNIT_SYSTEMS = ['imperial', 'metric'] as const

const tangentOfDegrees = (degrees: number) => Math.tan((degrees * Math.PI) / 180)

describe('a pitch written as a ratio or an angle', () => {
  it.each([
    { text: '6/12', pitch: 0.5 },
    { text: '6:12', pitch: 0.5 },
    { text: '6 / 12', pitch: 0.5 },
    { text: '6 in 12', pitch: 0.5 },
    { text: '6in12', pitch: 0.5 },
    { text: '6 IN 12', pitch: 0.5 },
    { text: '7.5/12', pitch: 0.625 },
    { text: '4/10', pitch: 0.4 },
    { text: '35°', pitch: tangentOfDegrees(35) },
    { text: '35 °', pitch: tangentOfDegrees(35) },
    { text: '35 deg', pitch: tangentOfDegrees(35) },
    { text: '35 degrees', pitch: tangentOfDegrees(35) },
  ])('reads $text the same in both unit systems', ({ text, pitch }) => {
    for (const units of BOTH_UNIT_SYSTEMS) {
      expect(parsePitch(text, units)).toBeCloseTo(pitch, 10)
    }
  })

  it('reads a bare number in the unit of the project', () => {
    expect(parsePitch('6', 'imperial')).toBeCloseTo(0.5, 10)
    expect(parsePitch('6', 'metric')).toBeCloseTo(tangentOfDegrees(6), 10)
  })

  it('takes the printed limit written as an angle as the maximum pitch in both unit systems', () => {
    const printedAngle = `${formatPitch(MAXIMUM_ROOF_PITCH, 'metric')}°`

    for (const units of BOTH_UNIT_SYSTEMS) {
      expect(parsePitch(printedAngle, units)).toBe(MAXIMUM_ROOF_PITCH)
    }
  })

  it('gives a ratio none of the tolerance of the printed degrees in either unit system', () => {
    for (const units of BOTH_UNIT_SYSTEMS) {
      expect(parsePitch('60/12', units)).toBe(MAXIMUM_ROOF_PITCH)
      expect(parsePitch('60.04/12', units)).toBeNull()
    }
  })

  it.each(['6/0', '6/', '/12', '6/12/3', '6 in', '6,5', '0x10', '1e1'])(
    'does not read %s as a pitch',
    (text) => {
      expect(isPitchText(text)).toBe(false)
      for (const units of BOTH_UNIT_SYSTEMS) {
        expect(parsePitch(text, units)).toBeNull()
      }
    },
  )

  it.each(['-6', '-6/12', '-35°', '-135', '-135°'])(
    'reads %s as a pitch out of range, also where a level plane is taken',
    (text) => {
      expect(isPitchText(text)).toBe(true)
      for (const units of BOTH_UNIT_SYSTEMS) {
        expect(parsePitch(text, units)).toBeNull()
        expect(parsePitchOrLevel(text, units)).toBeNull()
      }
    },
  )

  it.each(['0/12', '0°'])('reads %s as level only where a level plane is taken', (text) => {
    expect(isPitchText(text)).toBe(true)
    for (const units of BOTH_UNIT_SYSTEMS) {
      expect(parsePitchOrLevel(text, units)).toBe(0)
      expect(parsePitch(text, units)).toBeNull()
    }
  })
})

describe('pitchHint', () => {
  it('says what to type, in the unit of the project first', () => {
    expect(pitchHint('imperial')).toBe(
      'Enter a rise in 12, such as 6 or 6/12, or an angle such as 30°.',
    )
    expect(pitchHint('metric')).toBe(
      'Enter an angle in degrees, such as 30, or a rise in 12 such as 6/12.',
    )
  })
})

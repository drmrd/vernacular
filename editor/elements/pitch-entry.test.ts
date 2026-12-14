import { describe, expect, it } from 'vitest'
import { MAXIMUM_ROOF_PITCH } from '../../core'
import { formatPitch, parsePitch, pitchRangeMessage } from './pitch-entry'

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
})

describe('pitchRangeMessage', () => {
  it('names the range in the unit of the project', () => {
    expect(pitchRangeMessage('imperial')).toContain(`${MAXIMUM_ROOF_PITCH * 12} in 12`)
    expect(pitchRangeMessage('metric')).toContain('78.7')
    expect(pitchRangeMessage('metric')).toContain('degrees')
  })
})

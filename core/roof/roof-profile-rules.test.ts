import { describe, expect, it } from 'vitest'
import type { Roof, RoofBreak } from '../model/roof'
import { acceptedRoof, checkedRoof } from './roof-rules'
import { sampleRoof } from './roof-samples-test-support'

const LOWER_PITCH = 2
const BREAK_HEIGHT_MM = 2000
const PITCH_ABOVE = 0.5

const BREAK: RoofBreak = { height: BREAK_HEIGHT_MM, pitchAbove: PITCH_ABOVE }

function mansard(overrides: Partial<Roof> = {}): Roof {
  return sampleRoof({}, { pitch: LOWER_PITCH, profile: { breaks: [BREAK] }, ...overrides })
}

function withBreak(change: Partial<RoofBreak>): Roof {
  return mansard({ profile: { breaks: [{ ...BREAK, ...change }] } })
}

describe('checkedRoof with a profile', () => {
  it.each([
    ['an empty list of breaks', mansard({ profile: { breaks: [] } }), /exactly one break/i],
    [
      'two breaks, because one is the limit for now',
      mansard({ profile: { breaks: [BREAK, { height: 3000, pitchAbove: 0.2 }] } }),
      /exactly one break/i,
    ],
    ['a break height of 0', withBreak({ height: 0 }), /break height/i],
    ['a negative break height', withBreak({ height: -500 }), /break height/i],
    ['a break height of NaN', withBreak({ height: NaN }), /break height/i],
    ['a break height of Infinity', withBreak({ height: Infinity }), /break height/i],
    ['a negative pitch above the break', withBreak({ pitchAbove: -0.1 }), /upper pitch/i],
    ['a pitch above the break of NaN', withBreak({ pitchAbove: NaN }), /upper pitch/i],
    [
      'a pitch above the break equal to the pitch',
      withBreak({ pitchAbove: LOWER_PITCH }),
      /upper pitch/i,
    ],
    [
      'a pitch above the break over the pitch',
      withBreak({ pitchAbove: LOWER_PITCH + 0.5 }),
      /upper pitch/i,
    ],
    [
      'a pitch lowered to the pitch above the break',
      mansard({ pitch: PITCH_ABOVE }),
      /upper pitch/i,
    ],
    [
      'a pitch lowered under the pitch above the break',
      mansard({ pitch: PITCH_ABOVE / 2 }),
      /upper pitch/i,
    ],
  ])('refuses %s', (_name, roof, rule) => {
    expect(() => checkedRoof(roof)).toThrow(rule)
  })

  it.each([
    ['one break with a shallower pitch above', mansard()],
    ['a deck, which is a pitch above the break of 0', withBreak({ pitchAbove: 0 })],
    [
      'a pitch above the break just under the pitch',
      withBreak({ pitchAbove: LOWER_PITCH - 0.001 }),
    ],
  ])('accepts %s', (_name, roof) => {
    expect(checkedRoof(roof)).toEqual(roof)
  })
})

describe('acceptedRoof with a profile', () => {
  it.each([
    ['an empty list of breaks', mansard({ profile: { breaks: [] } })],
    ['a break height of 0', withBreak({ height: 0 })],
    ['a negative pitch above the break', withBreak({ pitchAbove: -0.1 })],
    ['a pitch above the break equal to the pitch', withBreak({ pitchAbove: LOWER_PITCH })],
    ['a pitch lowered to the pitch above the break', mansard({ pitch: PITCH_ABOVE })],
  ])('gives nothing for %s', (_name, roof) => {
    expect(acceptedRoof(roof)).toBeUndefined()
  })

  it('gives the roof for a deck', () => {
    const deck = withBreak({ pitchAbove: 0 })

    expect(acceptedRoof(deck)).toEqual(deck)
  })
})

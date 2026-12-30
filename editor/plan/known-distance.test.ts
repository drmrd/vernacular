import { describe, expect, it } from 'vitest'
import {
  NO_KNOWN_DISTANCE,
  entryUnitOf,
  inUnit,
  readKnownDistance,
  type KnownDistance,
} from './known-distance'

const LIMIT_SENTENCE = 'Known distance must be a positive length up to 100 m'
const UNREADABLE_SENTENCE = 'Enter a number, or a length such as 2.4 m or 8 ft 6 in.'
/** Eight and one sixteenth inches. */
const TYPED_INCHES_MM = 204.7875
const DIGITS = 9

const read = (mm: number) => ({ status: 'read', mm: expect.closeTo(mm, DIGITS) })

describe('a known distance with a bare number', () => {
  it('is blank before anything is entered, and with only spaces', () => {
    expect(NO_KNOWN_DISTANCE).toEqual({ text: '' })
    expect(readKnownDistance(NO_KNOWN_DISTANCE, 'metric')).toEqual({ status: 'blank' })
    expect(readKnownDistance({ text: '  ' }, 'imperial')).toEqual({ status: 'blank' })
  })

  it.each([
    { system: 'metric', text: '3', unit: 'm', mm: 3000 },
    { system: 'imperial', text: '10', unit: 'ft', mm: 3048 },
  ] as const)('is read in $unit in a $system project', ({ system, text, unit, mm }) => {
    expect(entryUnitOf({ text }, system)).toBe(unit)
    expect(readKnownDistance({ text }, system)).toEqual(read(mm))
  })

  it('is read in the picked unit', () => {
    const distance: KnownDistance = { text: '250', pickedUnit: 'cm' }

    expect(entryUnitOf(distance, 'metric')).toBe('cm')
    expect(readKnownDistance(distance, 'metric')).toEqual(read(2500))
  })

  it.each(['metric', 'imperial'] as const)(
    'gives way to a unit typed in the text, in a %s project',
    (system) => {
      const distance: KnownDistance = { text: '8 ft 6 in', pickedUnit: 'cm' }

      expect(readKnownDistance(distance, system)).toEqual(read(2590.8))
    },
  )
})

describe('a known distance that cannot scale an image', () => {
  it.each(['150 m', '0', '-2'])('is refused with the limit when it is %s', (text) => {
    expect(readKnownDistance({ text }, 'metric')).toEqual({
      status: 'refused',
      sentence: LIMIT_SENTENCE,
    })
  })

  it('is accepted at the limit of 100 m', () => {
    expect(readKnownDistance({ text: '100 m' }, 'metric')).toEqual(read(100_000))
  })

  it('is refused with the forms that are accepted when the text is no length', () => {
    expect(readKnownDistance({ text: 'abc' }, 'metric')).toEqual({
      status: 'refused',
      sentence: UNREADABLE_SENTENCE,
    })
  })
})

describe('a change of the unit of a known distance', () => {
  it('writes the length in the new unit', () => {
    const changed = inUnit({ text: '2.5' }, 'metric', 'cm')

    expect(changed).toMatchObject({ text: '250', pickedUnit: 'cm' })
    expect(readKnownDistance(changed, 'metric')).toEqual(read(2500))
  })

  it('returns the first text after a change there and back', () => {
    const inInches = inUnit({ text: '10' }, 'imperial', 'in')
    const inFeet = inUnit(inInches, 'imperial', 'ft')

    expect(inInches).toMatchObject({ text: '120', pickedUnit: 'in' })
    expect(inFeet).toMatchObject({ text: '10', pickedUnit: 'ft' })
  })

  it('keeps the exact length behind a text that it rounds, through two changes', () => {
    const inFeet = inUnit({ text: '8 1/16"' }, 'imperial', 'ft')
    const inInches = inUnit(inFeet, 'imperial', 'in')

    expect(inFeet.text).toBe('0.672')
    expect(readKnownDistance(inFeet, 'imperial')).toEqual(read(TYPED_INCHES_MM))
    expect(readKnownDistance(inInches, 'imperial')).toEqual(read(TYPED_INCHES_MM))
  })

  it('still refuses a length over the limit that it wrote in the new unit', () => {
    const changed = inUnit({ text: '250' }, 'metric', 'cm')

    expect(changed.text).toBe('25000')
    expect(readKnownDistance(changed, 'metric')).toEqual({
      status: 'refused',
      sentence: LIMIT_SENTENCE,
    })
  })

  it.each(['', 'abc'])('keeps the text "%s", which holds no length', (text) => {
    expect(inUnit({ text }, 'metric', 'cm')).toMatchObject({ text, pickedUnit: 'cm' })
  })
})

describe('a known distance after the units of the project change', () => {
  const keptFromCentimeters: KnownDistance = { text: '250', pickedUnit: 'cm', exactMm: 2500 }

  it('is read in the default unit of the new units, not at the length that was kept', () => {
    expect(entryUnitOf(keptFromCentimeters, 'imperial')).toBe('ft')
    expect(readKnownDistance(keptFromCentimeters, 'imperial')).toEqual(read(76_200))
  })

  it('writes that length in a unit that is picked then', () => {
    const changed = inUnit(keptFromCentimeters, 'imperial', 'in')

    expect(changed).toMatchObject({ text: '3000', pickedUnit: 'in' })
    expect(readKnownDistance(changed, 'imperial')).toEqual(read(76_200))
  })

  it('does not take up the kept length when no unit is picked', () => {
    expect(readKnownDistance({ text: '3', exactMm: 2500 }, 'metric')).toEqual(read(3000))
  })
})

import { describe, expect, it } from 'vitest'
import { parseLength, type AssumedUnit } from './parse-length'

const inInches = (text: string) => parseLength(text, { assumeUnit: 'in' })

describe('parseLength of a fraction with no unit, with inches assumed', () => {
  it.each([
    ['4 1/2', 114.3],
    ['4-1/2', 114.3],
    ['1/2', 12.7],
    ['13 3/4', 349.25],
    ['4 1/16', 103.1875],
    ['  4 1/2  ', 114.3],
    ['  1/2  ', 12.7],
    ['1.5 1/2', 50.8],
    ['1.25 1/2', 44.45],
    ['11/16', 17.4625],
  ])('reads "%s" as %d mm', (text, millimeters) => {
    expect(inInches(text)).toBeCloseTo(millimeters, 6)
  })

  it.each([
    ['-4 1/2', -114.3],
    ['-4-1/2', -114.3],
    ['-1/2', -12.7],
  ])('applies the leading minus of "%s" to the whole length', (text, millimeters) => {
    expect(inInches(text)).toBeCloseTo(millimeters, 6)
  })

  it.each([
    '4 1',
    '4 1/',
    '1/',
    '/2',
    '4 1/0',
    '1/0',
    '--1/2',
    '- 4 1/2',
    '4 -1/2',
    '4--1/2',
    '1/-2',
    '1/2/3',
    `6'-8`,
    `5' 6`,
    `6'-8 1/2`,
  ])('refuses "%s"', (text) => {
    expect(() => inInches(text)).toThrow()
  })
})

describe('parseLength of a fraction with no unit, without inches assumed', () => {
  const texts = ['4 1/2', '4-1/2', '1/2']
  const otherUnits: AssumedUnit[] = ['ft', 'm', 'cm', 'mm']

  describe.each(otherUnits)('with %s assumed', (assumeUnit) => {
    it.each(texts)('refuses "%s"', (text) => {
      expect(() => parseLength(text, { assumeUnit })).toThrow()
    })
  })

  it.each(texts)('refuses "%s" with no assumed unit', (text) => {
    expect(() => parseLength(text)).toThrow()
  })

  it('reads a fraction with an inch mark as inches, whatever unit is assumed', () => {
    expect(parseLength('4 1/2"', { assumeUnit: 'm' })).toBeCloseTo(114.3, 6)
  })
})

import { describe, expect, it } from 'vitest'
import { parseLength } from './parse-length'

describe('parseLength with a hyphen between feet and inches', () => {
  it.each([`6'-8"`, `6' - 8"`, '6 ft-8 in', '6 feet - 8 inches'])(
    'reads %s as six feet eight inches',
    (text) => {
      expect(parseLength(text)).toBeCloseTo(2032, 6)
    },
  )

  it.each([`6'-8 1/2"`, `6'-8-1/2"`, `6'-8.5"`])(
    'reads %s as six feet eight and a half inches',
    (text) => {
      expect(parseLength(text)).toBeCloseTo(2044.7, 6)
    },
  )

  it.each([
    [`6'-0"`, 1828.8],
    [`-6'-8"`, -2032],
    [`-8"`, -203.2],
    [`8-1/2"`, 215.9],
  ])('reads %s as %d mm', (text, millimeters) => {
    expect(parseLength(text)).toBeCloseTo(millimeters, 6)
  })

  it.each([`--8"`, `6'--8"`, `6'-`, `6'-"`, `- -8"`, `8" - 6'`, `6' "`, `- "`])(
    'refuses %s',
    (text) => {
      expect(() => parseLength(text)).toThrow()
    },
  )

  it('refuses inches after a hyphen that are still missing their mark, even with feet assumed', () => {
    expect(() => parseLength(`6'-8`, { assumeUnit: 'ft' })).toThrow()
  })
})

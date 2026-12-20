import { describe, expect, it } from 'vitest'
import { RuleError, requireRule } from '../model/require-rule'
import { assertNonNegativeLength, assertPositiveLength } from '../units/length-bounds'
import { rejectionOf } from './rejection-of'

function thrownBy(run: () => void): unknown {
  try {
    run()
  } catch (error) {
    return error
  }
  throw new Error('expected the call to throw')
}

describe('rejectionOf', () => {
  it('gives back the rejection that a rule error carries', () => {
    const error = thrownBy(() =>
      requireRule(false, 'roof/pitch-range', 'The pitch must be above 0 and at most 3.'),
    )

    expect(rejectionOf(error)).toEqual({
      rule: 'roof/pitch-range',
      message: 'The pitch must be above 0 and at most 3.',
      detail: null,
    })
  })

  it('maps a length that must be positive to length/positive, with the label and the value', () => {
    const error = thrownBy(() => assertPositiveLength(0, 'Width'))

    expect(rejectionOf(error)).toEqual({
      rule: 'length/positive',
      message: 'Width must be a positive length up to 100 m',
      detail: { label: 'Width', valueMm: 0 },
    })
  })

  it('maps a length that may be zero to length/non-negative, with the label and the value', () => {
    const error = thrownBy(() => assertNonNegativeLength(-5, 'Sill height'))

    expect(rejectionOf(error)).toEqual({
      rule: 'length/non-negative',
      message: 'Sill height must be 0 or greater, up to 100 m',
      detail: { label: 'Sill height', valueMm: -5 },
    })
  })

  it('keeps a length above the ceiling under the rule of its kind', () => {
    const tooLong = 100_001

    expect(rejectionOf(thrownBy(() => assertPositiveLength(tooLong, 'Depth')))?.rule).toBe(
      'length/positive',
    )
    expect(rejectionOf(thrownBy(() => assertNonNegativeLength(tooLong, 'Depth')))?.rule).toBe(
      'length/non-negative',
    )
  })

  it.each([
    ['an error that is no rule', new Error('The handler failed')],
    ['a type error', new TypeError('x is undefined')],
    [
      'an error that only has a rule error as its cause',
      new Error('wrapped', {
        cause: new RuleError({ rule: 'roof/pitch-range', message: 'No.', detail: null }),
      }),
    ],
    ['a string', 'The pitch is too steep.'],
    ['nothing', undefined],
  ])('gives null for %s', (_what, thrown) => {
    expect(rejectionOf(thrown)).toBeNull()
  })
})

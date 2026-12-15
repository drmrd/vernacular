import { describe, expect, it } from 'vitest'
import { RuleError, checkNumber, requireRule } from './require-rule'

function thrownBy(run: () => void): unknown {
  try {
    run()
  } catch (error) {
    return error
  }
  return undefined
}

describe('requireRule', () => {
  it('throws a RuleError with the message when the rule does not hold', () => {
    const error = thrownBy(() => requireRule(false, 'The width must be above zero.'))

    expect(error).toBeInstanceOf(RuleError)
    expect((error as Error).message).toBe('The width must be above zero.')
  })

  it('names the error RuleError so a caller can tell a refusal from a failure', () => {
    const error = thrownBy(() => requireRule(false, 'The width must be above zero.'))

    expect((error as Error).name).toBe('RuleError')
  })

  it('throws nothing when the rule holds', () => {
    expect(() => requireRule(true, 'Never shown.')).not.toThrow()
  })
})

describe('checkNumber', () => {
  it('throws a RuleError from checkNumber for a value that is not finite or not within the rule', () => {
    const positive = (value: number): boolean => value > 0

    for (const value of [Number.NaN, Number.POSITIVE_INFINITY, -1]) {
      expect(thrownBy(() => checkNumber(value, positive, 'Must be positive.'))).toBeInstanceOf(
        RuleError,
      )
    }
    expect(() => checkNumber(1, positive, 'Must be positive.')).not.toThrow()
  })
})

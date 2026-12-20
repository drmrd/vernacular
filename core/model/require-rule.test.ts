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

function ruleErrorThrownBy(run: () => void): RuleError {
  const error = thrownBy(run)
  if (!(error instanceof RuleError)) throw new Error('expected a RuleError')
  return error
}

describe('the rejection that a rule error carries', () => {
  it('names the rule and keeps the message, with no detail, when a rule is named', () => {
    const error = ruleErrorThrownBy(() =>
      requireRule(false, 'roof/pitch-range', 'The pitch must be above 0 and at most 3.'),
    )

    expect(error.rejection).toEqual({
      rule: 'roof/pitch-range',
      message: 'The pitch must be above 0 and at most 3.',
      detail: null,
    })
    expect(error.message).toBe('The pitch must be above 0 and at most 3.')
  })

  it('carries the rejection that a rule with detail builds, and shows its message', () => {
    const rejection = {
      rule: 'length/positive',
      message: 'Width must be a positive length up to 100 m',
      detail: { label: 'Width', valueMm: 0 },
    } as const

    const error = ruleErrorThrownBy(() => {
      throw new RuleError(rejection)
    })

    expect(error.rejection).toEqual(rejection)
    expect(error.message).toBe('Width must be a positive length up to 100 m')
  })

  it('reports a rule that was thrown without a name as rule/unnamed until every site names its rule', () => {
    const error = ruleErrorThrownBy(() => requireRule(false, 'The width must be above zero.'))

    expect(error.rejection).toEqual({
      rule: 'rule/unnamed',
      message: 'The width must be above zero.',
      detail: null,
    })
  })

  it('reports the rule that checkNumber was given by a caller that still names none as rule/unnamed', () => {
    const error = ruleErrorThrownBy(() =>
      checkNumber(-1, (value) => value > 0, 'Must be positive.'),
    )

    expect(error.rejection.rule).toBe('rule/unnamed')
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

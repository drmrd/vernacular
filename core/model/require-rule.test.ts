import { describe, expect, it } from 'vitest'
import type { RuleName } from './rejection'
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
    const error = thrownBy(() =>
      requireRule(false, 'site/ground-level', 'The width must be above zero.'),
    )

    expect(error).toBeInstanceOf(RuleError)
    expect((error as Error).message).toBe('The width must be above zero.')
  })

  it('names the error RuleError so a caller can tell a refusal from a failure', () => {
    const error = thrownBy(() =>
      requireRule(false, 'site/ground-level', 'The width must be above zero.'),
    )

    expect((error as Error).name).toBe('RuleError')
  })

  it('throws nothing when the rule holds', () => {
    expect(() => requireRule(true, 'site/ground-level', 'Never shown.')).not.toThrow()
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
})

const positive = (value: number): boolean => value > 0
const GROUND_LEVEL = { rule: 'site/ground-level', message: 'Must be positive.' } as const

describe('checkNumber', () => {
  it('throws a RuleError from checkNumber for a value that is not finite or not within the rule', () => {
    for (const value of [Number.NaN, Number.POSITIVE_INFINITY, -1]) {
      expect(thrownBy(() => checkNumber(value, positive, GROUND_LEVEL))).toBeInstanceOf(RuleError)
    }
    expect(() => checkNumber(1, positive, GROUND_LEVEL)).not.toThrow()
  })

  it('reports the rule name and the message that it was given, with no detail', () => {
    const error = ruleErrorThrownBy(() => checkNumber(-1, positive, GROUND_LEVEL))

    expect(error.rejection).toEqual({
      rule: 'site/ground-level',
      message: 'Must be positive.',
      detail: null,
    })
  })

  it('does not take a bare message as the third argument, because that would name no rule', () => {
    // RED while the overload exists: the directive is then unused and the typecheck fails.
    const unnamed = (): void => {
      // @ts-expect-error the third argument is the rule name and the message
      checkNumber(1, positive, 'Must be positive.')
    }

    expect(unnamed).toBeTypeOf('function')
  })
})

describe('a rule that has no name', () => {
  // RED while the legacy forms exist: each directive is then unused and the typecheck fails.
  it('cannot be thrown: no name is rule/unnamed, and neither requireRule nor RuleError takes a bare message', () => {
    // @ts-expect-error a rule needs a name, and rule/unnamed is not one
    const unnamed: RuleName = 'rule/unnamed'
    const bareRequire = (): void => {
      // @ts-expect-error requireRule takes the rule name before the message
      requireRule(true, 'A message with no rule.')
    }
    const bareError = (): RuleError =>
      // @ts-expect-error a RuleError is built from a rejection, which names its rule
      new RuleError('A message with no rule.')

    expect([unnamed, bareRequire, bareError]).toHaveLength(3)
  })
})

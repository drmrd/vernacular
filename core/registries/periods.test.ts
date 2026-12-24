import { describe, expect, it } from 'vitest'
import { getEntry } from './registry'
import {
  PERIOD_REGISTRY_VERSION,
  UNSET_PERIOD,
  builtinPeriods,
  periodLabel,
  periodName,
} from './periods'

describe('builtin periods', () => {
  it('seeds the MVP chronological periods with the registry version', () => {
    expect(builtinPeriods.version).toBe(PERIOD_REGISTRY_VERSION)

    const victorian = getEntry(builtinPeriods, 'victorian')
    expect(victorian?.displayName['en-US']).toBe('Victorian')
    expect(victorian?.approximateRange).toBe('c. 1837-1901')
  })

  it('includes the explicit unknown period for houses of uncertain date', () => {
    expect(getEntry(builtinPeriods, 'unknown')?.displayName['en-US']).toBe('Not set')
  })

  it('has an entry for the period that stands for none given', () => {
    expect(UNSET_PERIOD).toBe('unknown')
    expect(getEntry(builtinPeriods, UNSET_PERIOD)?.id).toBe(UNSET_PERIOD)
  })

  it('gives a range of years to every period except the unknown one', () => {
    const withoutRange = Object.values(builtinPeriods.entries)
      .filter((period) => period.approximateRange === undefined)
      .map((period) => period.id)

    expect(withoutRange).toEqual(['unknown'])
  })
})

describe('periodName', () => {
  it.each([
    ['victorian', 'Victorian'],
    ['early-republic', 'Early Republic'],
    ['unknown', 'Not set'],
    ['modern', 'modern'],
    ['constructor', 'constructor'],
  ])('names the stored period %s as "%s"', (period, name) => {
    expect(periodName(period)).toBe(name)
  })
})

describe('periodLabel', () => {
  it.each([
    ['victorian', 'Victorian, c. 1837-1901'],
    ['contemporary', 'Contemporary, c. 1970-present'],
    ['unknown', 'Not set'],
    ['modern', 'modern'],
    ['constructor', 'constructor'],
  ])('labels the stored period %s as "%s"', (period, label) => {
    expect(periodLabel(period)).toBe(label)
  })
})

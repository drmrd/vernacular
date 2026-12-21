import { describe, it, expect } from 'vitest'
import { rejectionMessage } from './rejection-message'
import { rejectedOutcome, SETTLED_OUTCOME } from './rejected-outcome-test-support'

describe('rejectionMessage', () => {
  it('gives the sentence of the rule that a rejected outcome names', () => {
    const outcome = rejectedOutcome({
      rule: 'site/ground-level',
      message: 'The ground level must be a number within 100 m of floor zero.',
      detail: null,
    })

    expect(rejectionMessage(outcome)).toBe(
      'The ground level must be a number within 100 m of floor zero.',
    )
  })

  it('gives the sentence of a length rule along with its detail', () => {
    const outcome = rejectedOutcome({
      rule: 'length/positive',
      message: 'Width must be a positive length up to 100 m',
      detail: { label: 'Width', valueMm: -5 },
    })

    expect(rejectionMessage(outcome)).toBe('Width must be a positive length up to 100 m')
  })

  it('gives nothing for an outcome that applied nothing wrong', () => {
    expect(rejectionMessage(SETTLED_OUTCOME)).toBeNull()
    expect(rejectionMessage({ status: 'applied', changes: emptyChanges() })).toBeNull()
  })

  it('gives nothing when the handler returned no outcome at all', () => {
    expect(rejectionMessage(undefined)).toBeNull()
  })
})

function emptyChanges() {
  return {
    created: [],
    changed: [],
    removed: [],
    floors: { created: [], changed: [], removed: [] },
    parts: [],
  }
}

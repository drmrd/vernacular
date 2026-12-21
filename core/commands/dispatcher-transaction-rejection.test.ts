import { describe, expect, it } from 'vitest'
import { rejectionOfOutcome } from './testing/outcome-of'
import { append, limit, set, shelf, shelfDispatcher } from './testing/shelf-fixture'

function openTransactionWithTwoSteps() {
  const state = shelf()
  const dispatcher = shelfDispatcher(state)
  const transaction = dispatcher.begin('Arrange the shelf')
  const steps = [set(5), append(4)]
  steps.forEach((step) => transaction.dispatch(step))
  return { state, dispatcher, transaction, steps }
}

describe('a step that breaks a rule in an open transaction', () => {
  it('is rejected with the rule and leaves the document as the earlier steps made it', () => {
    const { state, transaction } = openTransactionWithTwoSteps()
    const itemsBefore = state.items

    const outcome = transaction.dispatch(limit(11))

    expect(rejectionOfOutcome(outcome).rule).toBe('roof/pitch-range')
    expect(state).toEqual({ count: 5, items: [1, 2, 4] })
    expect(state.items).toBe(itemsBefore)
  })

  it('leaves the transaction open, so that a later step and the commit keep the earlier ones', () => {
    const { dispatcher, transaction, steps } = openTransactionWithTwoSteps()
    transaction.dispatch(limit(11))
    const later = append(9)

    transaction.dispatch(later)
    const outcome = transaction.commit()

    expect(outcome.status).toBe('applied')
    expect(dispatcher.history()).toHaveLength(1)
    expect(dispatcher.history()[0]?.commands).toEqual([...steps, later])
  })

  it('leaves a transaction that held no step open, and unchanged at the commit', () => {
    const dispatcher = shelfDispatcher()
    const transaction = dispatcher.begin('Arrange the shelf')

    transaction.dispatch(limit(11))

    expect(transaction.isOpen()).toBe(true)
    expect(transaction.commit()).toEqual({ status: 'unchanged' })
    expect(dispatcher.history()).toEqual([])
  })
})

describe('a replace that holds a command that breaks a rule', () => {
  it('is rejected and keeps the content that the transaction had', () => {
    const { state, dispatcher, transaction, steps } = openTransactionWithTwoSteps()

    const outcome = transaction.replace([set(7), limit(11)])

    expect(rejectionOfOutcome(outcome).rule).toBe('roof/pitch-range')
    expect(state).toEqual({ count: 5, items: [1, 2, 4] })
    expect(transaction.isOpen()).toBe(true)
    transaction.commit()
    expect(dispatcher.history()[0]?.commands).toEqual(steps)
  })
})

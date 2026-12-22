import { describe, expect, it } from 'vitest'
import { append, limit, set, shelf, shelfDispatcher } from './testing/shelf-fixture'

describe('canUndo with a transaction', () => {
  it('is false for a transaction that was discarded, on an empty history', () => {
    const dispatcher = shelfDispatcher()
    const transaction = dispatcher.begin('Arrange the shelf')
    transaction.dispatch(set(5))
    expect(dispatcher.canUndo()).toBe(true)

    transaction.discard()

    expect(dispatcher.canUndo()).toBe(false)
  })

  it('is false after the one committed transaction was undone', () => {
    const dispatcher = shelfDispatcher()
    const transaction = dispatcher.begin('Arrange the shelf')
    transaction.dispatch(set(5))
    transaction.commit()
    expect(dispatcher.canUndo()).toBe(true)

    dispatcher.undo()

    expect(dispatcher.canUndo()).toBe(false)
  })

  it('is false for an open transaction with no step, on an empty history', () => {
    const dispatcher = shelfDispatcher()

    dispatcher.begin('Arrange the shelf')

    expect(dispatcher.canUndo()).toBe(false)
  })
})

describe('canUndo after a replace of the content of a transaction', () => {
  it('is false when every command of the replace changes nothing, on an empty history', () => {
    const dispatcher = shelfDispatcher()
    const transaction = dispatcher.begin('Scrub the count')
    transaction.dispatch(set(5))

    transaction.replace([set(0)])

    expect(dispatcher.canUndo()).toBe(false)
    expect(transaction.commit()).toEqual({ status: 'unchanged' })
    expect(dispatcher.history()).toHaveLength(0)
  })
})

describe('the committed document after a transact that a rule rejected', () => {
  it('is the document itself, since no transaction is left open', () => {
    const state = shelf()
    const dispatcher = shelfDispatcher(state)

    const outcome = dispatcher.transact('Arrange the shelf', [set(5), append(4), limit(11)])

    expect(outcome.status).toBe('rejected')
    expect(dispatcher.committed()).toBe(state)
  })
})

import { describe, expect, it } from 'vitest'
import { listed, listing } from './testing/listed-changes'
import { append, set, setItems, shelf, shelfDispatcher } from './testing/shelf-fixture'

/** A shelf with one step to undo and one to redo, so that a transaction has history to leave alone. */
function shelfInTheMiddleOfItsHistory() {
  const state = shelf()
  const dispatcher = shelfDispatcher(state)
  dispatcher.dispatch(set(1))
  dispatcher.dispatch(set(2))
  dispatcher.undo()
  return { state, dispatcher }
}

describe('discarding a transaction', () => {
  it('puts back every slice as the very object it was before begin', () => {
    const { state, dispatcher } = shelfInTheMiddleOfItsHistory()
    const itemsBefore = state.items
    const transaction = dispatcher.begin('Arrange the shelf')
    transaction.dispatch(set(5))
    transaction.dispatch(append(9))

    transaction.discard()

    expect(state.count).toBe(1)
    expect(state.items).toBe(itemsBefore)
    expect(transaction.isOpen()).toBe(false)
  })

  it('returns the changes back to the committed document', () => {
    const { dispatcher } = shelfInTheMiddleOfItsHistory()
    const transaction = dispatcher.begin('Arrange the shelf')
    transaction.dispatch(set(5))
    transaction.dispatch(append(9))

    const outcome = transaction.discard()

    expect(outcome.status).toBe('applied')
    expect(outcome.status === 'applied' && listed(outcome.changes)).toEqual(
      listing({ parts: ['count', 'items'] }),
    )
  })

  it('leaves the history and the redo stack as they were', () => {
    const { dispatcher } = shelfInTheMiddleOfItsHistory()
    const historyBefore = [...dispatcher.history()]
    const transaction = dispatcher.begin('Arrange the shelf')
    transaction.dispatch(set(5))

    transaction.discard()

    expect(dispatcher.history()).toEqual(historyBefore)
    expect(dispatcher.canUndo()).toBe(true)
    expect(dispatcher.canRedo()).toBe(true)
  })

  it('is unchanged when the transaction held no step', () => {
    const { dispatcher } = shelfInTheMiddleOfItsHistory()
    const transaction = dispatcher.begin('Arrange the shelf')

    expect(transaction.discard()).toEqual({ status: 'unchanged' })
  })
})

describe('committing a transaction that ends where it began', () => {
  function transactionThatReturns() {
    const { state, dispatcher } = shelfInTheMiddleOfItsHistory()
    const itemsBefore = state.items
    const transaction = dispatcher.begin('Arrange the shelf')
    transaction.dispatch(set(5))
    transaction.dispatch(setItems([7, 8]))
    transaction.dispatch(set(1))
    transaction.dispatch(setItems([...itemsBefore]))
    return { state, dispatcher, transaction, itemsBefore }
  }

  it('is unchanged and adds no history entry', () => {
    const { dispatcher, transaction } = transactionThatReturns()
    const historyBefore = [...dispatcher.history()]

    const outcome = transaction.commit()

    expect(outcome).toEqual({ status: 'unchanged' })
    expect(dispatcher.history()).toEqual(historyBefore)
    expect(transaction.isOpen()).toBe(false)
  })

  it('keeps the redo stack and puts back the slices that it began with', () => {
    const { state, dispatcher, transaction, itemsBefore } = transactionThatReturns()

    transaction.commit()

    expect(dispatcher.canRedo()).toBe(true)
    expect(state.items).toBe(itemsBefore)
    expect(state.count).toBe(1)
  })
})

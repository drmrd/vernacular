import { describe, expect, it } from 'vitest'
import { rejectionOfOutcome } from './testing/outcome-of'
import { listed, listing } from './testing/listed-changes'
import { append, set, shelf, shelfDispatcher } from './testing/shelf-fixture'

function openTransactionWithOneStep() {
  const state = shelf()
  const dispatcher = shelfDispatcher(state)
  const transaction = dispatcher.begin('Arrange the shelf')
  transaction.dispatch(set(5))
  return { state, dispatcher, transaction }
}

describe('a plain dispatch while a transaction is open', () => {
  it('commits the transaction first and then adds its own entry', () => {
    const { state, dispatcher, transaction } = openTransactionWithOneStep()

    const outcome = dispatcher.dispatch(append(9))

    expect(outcome.status).toBe('applied')
    expect(transaction.isOpen()).toBe(false)
    expect(dispatcher.history().map((entry) => entry.description)).toEqual([
      'Arrange the shelf',
      'append 9',
    ])
    expect(state).toEqual({ count: 5, items: [1, 2, 9] })
    expect(dispatcher.committed()).toBe(state)
  })
})

describe('a second begin while a transaction is open', () => {
  it('commits the first transaction and opens the second on the document that results', () => {
    const { state, dispatcher, transaction } = openTransactionWithOneStep()

    const second = dispatcher.begin('Second')
    second.dispatch(append(9))

    expect(transaction.isOpen()).toBe(false)
    expect(second.isOpen()).toBe(true)
    expect(dispatcher.history()).toHaveLength(1)
    expect(dispatcher.committed()).toEqual({ count: 5, items: [1, 2] })
    expect(state).toEqual({ count: 5, items: [1, 2, 9] })
  })
})

describe('an undo while a transaction is open', () => {
  it('commits the transaction and then undoes it, so the change in progress goes away', () => {
    const { state, dispatcher, transaction } = openTransactionWithOneStep()

    const outcome = dispatcher.undo()

    expect(outcome.status === 'applied' && listed(outcome.changes)).toEqual(
      listing({ parts: ['count'] }),
    )
    expect(transaction.isOpen()).toBe(false)
    expect(state).toEqual(shelf())
    expect(dispatcher.canUndo()).toBe(false)
    expect(dispatcher.canRedo()).toBe(true)
  })

  it('is followed by a redo that brings the change in progress back', () => {
    const { state, dispatcher } = openTransactionWithOneStep()
    dispatcher.undo()

    dispatcher.redo()

    expect(state.count).toBe(5)
    expect(dispatcher.history()[0]?.description).toBe('Arrange the shelf')
  })
})

describe('a redo while a transaction is open', () => {
  it('commits the transaction, which clears the redo stack, and reports unchanged', () => {
    const state = shelf()
    const dispatcher = shelfDispatcher(state)
    dispatcher.dispatch(append(9))
    dispatcher.undo()
    const transaction = dispatcher.begin('Arrange the shelf')
    transaction.dispatch(set(5))

    const outcome = dispatcher.redo()

    expect(outcome).toEqual({ status: 'unchanged' })
    expect(transaction.isOpen()).toBe(false)
    expect(dispatcher.canRedo()).toBe(false)
    expect(dispatcher.history().map((entry) => entry.description)).toEqual(['Arrange the shelf'])
    expect(state).toEqual({ count: 5, items: [1, 2] })
  })
})

describe('a redo while a transaction with no step is open', () => {
  it('redoes the undone step, since the transaction has nothing to commit', () => {
    const state = shelf()
    const dispatcher = shelfDispatcher(state)
    dispatcher.dispatch(append(9))
    dispatcher.undo()
    dispatcher.begin('Nothing yet')

    const outcome = dispatcher.redo()

    expect(outcome.status).toBe('applied')
    expect(state).toEqual({ count: 0, items: [1, 2, 9] })
    expect(dispatcher.canRedo()).toBe(false)
  })
})

describe('the handle of a transaction that another write committed', () => {
  function endedHandle() {
    const { state, dispatcher, transaction } = openTransactionWithOneStep()
    dispatcher.dispatch(append(9))
    return { state, dispatcher, transaction }
  }

  it('reports that it is no longer open', () => {
    expect(endedHandle().transaction.isOpen()).toBe(false)
  })

  it.each([
    [
      'a step',
      (transaction: ReturnType<typeof endedHandle>['transaction']) => transaction.dispatch(set(7)),
    ],
    [
      'a replace',
      (transaction: ReturnType<typeof endedHandle>['transaction']) => transaction.replace([set(7)]),
    ],
  ])('rejects %s with the rule session/transaction-ended and changes nothing', (_what, act) => {
    const { state, dispatcher, transaction } = endedHandle()
    const before = structuredClone(state)
    const entries = dispatcher.history().length

    const rejection = rejectionOfOutcome(act(transaction))

    expect(rejection).toEqual({
      rule: 'session/transaction-ended',
      message: expect.stringMatching(/\S/),
      detail: null,
    })
    expect(state).toEqual(before)
    expect(dispatcher.history()).toHaveLength(entries)
  })

  it('reports unchanged for a commit and for a discard, and keeps the document as it is', () => {
    const { state, dispatcher, transaction } = endedHandle()
    const before = structuredClone(state)
    const entries = dispatcher.history().length

    expect(transaction.commit()).toEqual({ status: 'unchanged' })
    expect(transaction.discard()).toEqual({ status: 'unchanged' })

    expect(state).toEqual(before)
    expect(dispatcher.history()).toHaveLength(entries)
  })
})

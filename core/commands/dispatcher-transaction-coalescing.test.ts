import { describe, expect, it } from 'vitest'
import type { CommandOf, LegacyCoalescing } from './command'
import { append, set, shelf, shelfDispatcher } from './testing/shelf-fixture'
import type { ShelfCommands } from './testing/shelf-fixture'

/** An append that merges into the append before it, as the porch and roof edits merge today. */
function mergingAppend(item: number): CommandOf<ShelfCommands> & LegacyCoalescing<ShelfCommands> {
  return {
    ...append(item),
    coalesceWith: (previous) => (previous.type === 'append' ? append(item) : null),
  }
}

describe('a command that can merge, dispatched right after a transaction committed', () => {
  function afterTransaction() {
    const state = shelf()
    const dispatcher = shelfDispatcher(state)
    dispatcher.transact('Arrange the shelf', [set(5), append(4)])
    dispatcher.dispatch(mergingAppend(9))
    return { state, dispatcher }
  }

  it('is an undo step of its own, and the transaction keeps its description and commands', () => {
    const { dispatcher } = afterTransaction()

    const [transaction, own] = dispatcher.history()

    expect(dispatcher.history()).toHaveLength(2)
    expect(transaction?.description).toBe('Arrange the shelf')
    expect(transaction?.commands.map((command) => command.description)).toEqual([
      'set 5',
      'append 4',
    ])
    expect(own?.description).toBe('append 9')
  })

  it('is taken back by one undo that leaves the transaction in place', () => {
    const { state, dispatcher } = afterTransaction()

    dispatcher.undo()

    expect(state).toEqual({ count: 5, items: [1, 2, 4] })
    expect(dispatcher.canUndo()).toBe(true)
  })
})

describe('a command that can merge, dispatched when a committed transaction is the newest step', () => {
  const transactionCommands = ['set 5', 'append 4']

  function committedTransaction() {
    const dispatcher = shelfDispatcher()
    dispatcher.transact('Arrange the shelf', [set(5), append(4)])
    return dispatcher
  }

  function expectTransactionWhole(dispatcher: ReturnType<typeof committedTransaction>) {
    const [transaction] = dispatcher.history()
    expect(dispatcher.history()).toHaveLength(2)
    expect(transaction?.description).toBe('Arrange the shelf')
    expect(transaction?.commands.map((command) => command.description)).toEqual(transactionCommands)
  }

  it('pin: is an undo step of its own after the transaction was undone and redone', () => {
    const dispatcher = committedTransaction()
    dispatcher.undo()
    dispatcher.redo()

    dispatcher.dispatch(mergingAppend(9))

    expectTransactionWhole(dispatcher)
  })

  it('pin: is an undo step of its own after an undo of a step after it left the transaction newest', () => {
    const dispatcher = committedTransaction()
    dispatcher.dispatch(mergingAppend(9))
    dispatcher.undo()

    dispatcher.dispatch(mergingAppend(7))

    expectTransactionWhole(dispatcher)
    expect(dispatcher.history()[1]?.description).toBe('append 7')
  })
})

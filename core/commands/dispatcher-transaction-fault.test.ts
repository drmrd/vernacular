import { describe, expect, it } from 'vitest'
import { CommandRegistry } from './command-registry'
import type { CommandOf } from './command'
import { Dispatcher } from './dispatcher'
import { set, shelf } from './testing/shelf-fixture'
import type { Shelf, ShelfCommands } from './testing/shelf-fixture'

type FaultyCommands = Pick<ShelfCommands, 'set'> & { crash: { value: number } }

/** A command whose handler changes the count and then fails with a fault that is no rule. */
function crash(value: number): CommandOf<FaultyCommands, 'crash'> {
  return { type: 'crash', params: { value }, description: `crash ${value}` }
}

function faultyDispatcher(state: Shelf): Dispatcher<Shelf, FaultyCommands> {
  const registry = new CommandRegistry<Shelf, FaultyCommands>()
    .register('set', {
      apply(target, { value }) {
        target.count = value
      },
    })
    .register('crash', {
      apply(target, { value }) {
        target.count = value
        throw new Error('the handler broke')
      },
    })
  return new Dispatcher<Shelf, FaultyCommands>(state, registry)
}

describe('a handler fault inside a replace', () => {
  it('leaves the document as it was before the call and the transaction open with what it held', () => {
    const state = shelf()
    const dispatcher = faultyDispatcher(state)
    const transaction = dispatcher.begin('Move the shelf')
    transaction.dispatch(set(3))

    expect(() => transaction.replace([set(5), crash(7)])).toThrow(/crash/)

    expect(state).toEqual({ count: 3, items: [1, 2] })
    expect(transaction.isOpen()).toBe(true)
    transaction.commit()
    expect(dispatcher.history().map((entry) => entry.commands.map((c) => c.description))).toEqual([
      ['set 3'],
    ])
  })
})

describe('a handler fault inside a transact', () => {
  function faultedTransact() {
    const state = shelf()
    const dispatcher = faultyDispatcher(state)
    const thrown = () => dispatcher.transact('Arrange the shelf', [set(5), crash(7)])
    return { state, dispatcher, thrown }
  }

  it('leaves the document as it was, with no step and no transaction open', () => {
    const { state, dispatcher, thrown } = faultedTransact()

    expect(thrown).toThrow(/crash/)

    expect(state).toEqual(shelf())
    expect(dispatcher.committed()).toBe(state)
    expect(dispatcher.canUndo()).toBe(false)
    expect(dispatcher.history()).toEqual([])
  })

  it('does not turn the next write into a step with no command', () => {
    const { dispatcher, thrown } = faultedTransact()
    expect(thrown).toThrow()

    dispatcher.dispatch(set(1))

    expect(dispatcher.history().map((entry) => entry.description)).toEqual(['set 1'])
  })
})

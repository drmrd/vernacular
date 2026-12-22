import { describe, expect, it } from 'vitest'
import { CommandRegistry } from './command-registry'
import { Dispatcher } from './dispatcher'
import { set as setShelf, shelfDispatcher } from './testing/shelf-fixture'

interface Lamp {
  lit: boolean
}

interface LampCommands {
  set: { lit: boolean }
}

const set = (lit: boolean) => ({ type: 'set' as const, params: { lit }, description: 'set' })

describe('whether a dispatcher can redo', () => {
  it('is true only between an undo and the next redo or command', () => {
    const registry = new CommandRegistry<Lamp, LampCommands>().register('set', {
      apply(state, params) {
        state.lit = params.lit
      },
    })
    const dispatcher = new Dispatcher({ lit: false }, registry)
    dispatcher.dispatch(set(true))
    expect(dispatcher.canRedo()).toBe(false)

    dispatcher.undo()
    expect(dispatcher.canRedo()).toBe(true)

    dispatcher.redo()
    expect(dispatcher.canRedo()).toBe(false)

    dispatcher.undo()
    dispatcher.dispatch(set(true))
    expect(dispatcher.canRedo()).toBe(false)
  })
})

describe('whether a dispatcher can redo while a transaction holds a step', () => {
  it('is false, since a redo would commit the transaction and clear what it could redo', () => {
    const dispatcher = shelfDispatcher()
    dispatcher.dispatch(setShelf(3))
    dispatcher.undo()
    expect(dispatcher.canRedo()).toBe(true)

    dispatcher.begin('Arrange the shelf').dispatch(setShelf(5))

    expect(dispatcher.canRedo()).toBe(false)
    expect(dispatcher.redo()).toEqual({ status: 'unchanged' })
  })

  it('stays true while the open transaction holds no step', () => {
    const dispatcher = shelfDispatcher()
    dispatcher.dispatch(setShelf(3))
    dispatcher.undo()

    dispatcher.begin('Arrange the shelf')

    expect(dispatcher.canRedo()).toBe(true)
  })
})

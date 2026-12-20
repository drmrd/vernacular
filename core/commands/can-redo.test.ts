import { describe, expect, it } from 'vitest'
import { CommandRegistry } from './command-registry'
import { Dispatcher } from './dispatcher'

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

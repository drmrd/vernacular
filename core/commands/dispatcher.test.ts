import { describe, expect, it } from 'vitest'
import type { CommandHandler, CommandOf } from './command'
import { CommandRegistry } from './command-registry'
import { Dispatcher } from './dispatcher'

interface Counter {
  value: number
}

interface CounterCommands {
  set: { value: number }
  boom: undefined
}

function setValue(value: number): CommandOf<CounterCommands, 'set'> {
  return { type: 'set', params: { value }, description: `set ${value}` }
}

function counterRegistry(): CommandRegistry<Counter, CounterCommands> {
  const handler: CommandHandler<Counter, { value: number }> = {
    apply(state, params) {
      state.value = params.value
    },
  }
  return new CommandRegistry<Counter, CounterCommands>().register('set', handler)
}

describe('Dispatcher', () => {
  it('applies a command to the state', () => {
    const state: Counter = { value: 0 }
    const dispatcher = new Dispatcher(state, counterRegistry())

    dispatcher.dispatch(setValue(5))

    expect(state.value).toBe(5)
  })

  it('undoes and redoes the last command', () => {
    const state: Counter = { value: 0 }
    const dispatcher = new Dispatcher(state, counterRegistry())

    dispatcher.dispatch(setValue(5))
    expect(dispatcher.undo().status).toBe('applied')
    expect(state.value).toBe(0)
    expect(dispatcher.redo().status).toBe('applied')
    expect(state.value).toBe(5)
  })

  it('reports false when there is nothing to undo or redo', () => {
    const dispatcher = new Dispatcher({ value: 0 }, counterRegistry())

    expect(dispatcher.undo().status).toBe('unchanged')
    expect(dispatcher.redo().status).toBe('unchanged')
  })

  it('canRedo reflects whether an undone command can be redone', () => {
    const state: Counter = { value: 0 }
    const dispatcher = new Dispatcher(state, counterRegistry())

    expect(dispatcher.canRedo()).toBe(false)

    dispatcher.dispatch(setValue(5))
    dispatcher.undo()
    expect(dispatcher.canRedo()).toBe(true)

    dispatcher.redo()
    expect(dispatcher.canRedo()).toBe(false)
  })

  it('discards the redo branch after a new command', () => {
    const state: Counter = { value: 0 }
    const dispatcher = new Dispatcher(state, counterRegistry())

    dispatcher.dispatch(setValue(1))
    dispatcher.dispatch(setValue(2))
    dispatcher.undo()
    dispatcher.dispatch(setValue(9))

    expect(dispatcher.redo().status).toBe('unchanged')
    expect(state.value).toBe(9)
  })

  it('rolls back and leaves history untouched when a handler throws', () => {
    const state: Counter = { value: 7 }
    const registry = new CommandRegistry<Counter, CounterCommands>().register('boom', {
      apply(current) {
        current.value = -1
        throw new Error('handler exploded')
      },
    })
    const dispatcher = new Dispatcher(state, registry)

    expect(() =>
      dispatcher.dispatch({ type: 'boom', params: undefined, description: 'boom' }),
    ).toThrow('rolled back')
    expect(state.value).toBe(7)
    expect(dispatcher.canUndo()).toBe(false)
  })

  it('throws when dispatching an unregistered command type', () => {
    const dispatcher = new Dispatcher({ value: 0 }, new CommandRegistry<Counter, CounterCommands>())

    expect(() => dispatcher.dispatch(setValue(1))).toThrow('No handler')
  })
})

describe('the types of Dispatcher', () => {
  it('does not dispatch a command with a wrong parameter', () => {
    const dispatcher = new Dispatcher({ value: 0 }, counterRegistry())

    // @ts-expect-error the value is a number
    dispatcher.dispatch({ type: 'set', params: { value: '5' }, description: 'Set' })
  })

  it('does not dispatch a command whose type is any text', () => {
    const dispatcher = new Dispatcher({ value: 0 }, counterRegistry())
    const untyped = { type: 'missing', params: { value: 5 }, description: 'Set' }

    // @ts-expect-error the type is not one of the map
    expect(() => dispatcher.dispatch(untyped)).toThrow('No handler')
  })
})

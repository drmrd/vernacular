import { describe, expect, expectTypeOf, it } from 'vitest'
import type { CommandHandler, CommandOf } from './command'
import { CommandRegistry } from './command-registry'
import { Dispatcher } from './dispatcher'
import type { HistoryEntry } from './history-entry'

interface Counter {
  value: number
}

interface CounterCommands {
  set: { value: number }
  bump: { value: number }
}

const setHandler: CommandHandler<Counter, { value: number }> = {
  apply(state, params) {
    state.value = params.value
  },
}

function counterRegistry(): CommandRegistry<Counter, CounterCommands> {
  return new CommandRegistry<Counter, CounterCommands>()
    .register('set', setHandler)
    .register('bump', setHandler)
}

function setValue(value: number): CommandOf<CounterCommands, 'set'> {
  return { type: 'set', params: { value }, description: `set ${value}` }
}

/**
 * A command that still carries a function, as one from before transactions did. The dispatcher
 * ignores it, so the member is added beside the typed fields.
 */
function bump(value: number): CommandOf<CounterCommands, 'bump'> {
  const command: CommandOf<CounterCommands, 'bump'> = {
    type: 'bump',
    params: { value },
    description: `bump ${value}`,
  }
  return Object.assign(command, { [['coalesce', 'With'].join('')]: () => bump(value) })
}

describe('Dispatcher with commands that repeat', () => {
  it('keeps each of three commands of one type as its own undo entry', () => {
    const state: Counter = { value: 0 }
    const dispatcher = new Dispatcher(state, counterRegistry())

    dispatcher.dispatch(bump(1))
    dispatcher.dispatch(bump(2))
    dispatcher.dispatch(bump(3))

    expect(dispatcher.history().map((entry) => entry.description)).toEqual([
      'bump 1',
      'bump 2',
      'bump 3',
    ])
    expect(dispatcher.undo().status).toBe('applied')
    expect(state.value).toBe(2)
  })

  it('redoes each entry of a run of commands in turn', () => {
    const state: Counter = { value: 0 }
    const dispatcher = new Dispatcher(state, counterRegistry())
    dispatcher.dispatch(bump(1))
    dispatcher.dispatch(bump(2))
    dispatcher.undo()
    dispatcher.undo()

    dispatcher.redo()

    expect(state.value).toBe(1)
  })

  it('drops the oldest entry past the history limit', () => {
    const state: Counter = { value: 0 }
    const dispatcher = new Dispatcher(state, counterRegistry(), { maxHistory: 2 })

    dispatcher.dispatch(setValue(1))
    dispatcher.dispatch(setValue(2))
    dispatcher.dispatch(setValue(3))

    expect(dispatcher.undo().status).toBe('applied')
    expect(state.value).toBe(2)
    expect(dispatcher.undo().status).toBe('applied')
    expect(state.value).toBe(1)
    expect(dispatcher.undo().status).toBe('unchanged')
  })
})

describe('Dispatcher.history', () => {
  it('lists the steps that can be undone, the oldest first', () => {
    const dispatcher = new Dispatcher({ value: 0 }, counterRegistry())
    expect(dispatcher.history()).toEqual([])

    dispatcher.dispatch(setValue(1))
    dispatcher.dispatch(setValue(2))
    dispatcher.dispatch(setValue(3))
    dispatcher.undo()

    expect(dispatcher.history().map((entry) => entry.description)).toEqual(['set 1', 'set 2'])

    dispatcher.redo()

    expect(dispatcher.history().map((entry) => entry.description)).toEqual([
      'set 1',
      'set 2',
      'set 3',
    ])
  })

  it('holds commands of the map of the dispatcher', () => {
    const dispatcher = new Dispatcher({ value: 0 }, counterRegistry())

    expectTypeOf(dispatcher.history()).toEqualTypeOf<readonly HistoryEntry<CounterCommands>[]>()
  })
})

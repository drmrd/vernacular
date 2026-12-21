import { describe, expect, expectTypeOf, it } from 'vitest'
import type { CommandHandler, CommandOf, LegacyCoalescing } from './command'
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

/** A command that can merge itself with the one before it. */
type MergingCommand = CommandOf<CounterCommands, 'bump'> & LegacyCoalescing<CounterCommands>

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

function bump(value: number): MergingCommand {
  return {
    type: 'bump',
    params: { value },
    description: `bump ${value}`,
    coalesceWith(previous) {
      return previous.type === 'bump' ? bump(value) : null
    },
  }
}

describe('Dispatcher coalescing', () => {
  it('merges a continuous gesture into a single undo entry', () => {
    const state: Counter = { value: 0 }
    const dispatcher = new Dispatcher(state, counterRegistry())

    dispatcher.dispatch(bump(1))
    dispatcher.dispatch(bump(2))
    dispatcher.dispatch(bump(3))
    expect(state.value).toBe(3)

    expect(dispatcher.undo().status).toBe('applied')
    expect(state.value).toBe(0)
    expect(dispatcher.undo().status).toBe('unchanged')
  })

  it('redoes a coalesced gesture to its final value', () => {
    const state: Counter = { value: 0 }
    const dispatcher = new Dispatcher(state, counterRegistry())

    dispatcher.dispatch(bump(1))
    dispatcher.dispatch(bump(2))
    expect(dispatcher.undo().status).toBe('applied')
    expect(state.value).toBe(0)
    expect(dispatcher.undo().status).toBe('unchanged')

    expect(dispatcher.redo().status).toBe('applied')
    expect(state.value).toBe(2)
  })

  it('does not coalesce across different command types', () => {
    const state: Counter = { value: 0 }
    const dispatcher = new Dispatcher(state, counterRegistry())

    dispatcher.dispatch(setValue(1))
    dispatcher.dispatch(bump(2))

    expect(dispatcher.undo().status).toBe('applied')
    expect(state.value).toBe(1)
    expect(dispatcher.undo().status).toBe('applied')
    expect(state.value).toBe(0)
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

  it('gives a merged step the value before its first command and the value after its last', () => {
    const dispatcher = new Dispatcher({ value: 0 }, counterRegistry())

    dispatcher.dispatch(bump(1))
    dispatcher.dispatch(bump(2))
    dispatcher.dispatch(bump(3))

    expect(dispatcher.history()).toMatchObject([
      {
        description: 'bump 3',
        commands: [{ type: 'bump', params: { value: 3 }, description: 'bump 3' }],
        patch: [
          {
            key: 'value',
            before: { present: true, value: 0 },
            after: { present: true, value: 3 },
          },
        ],
      },
    ])
  })

  it('holds commands of the map of the dispatcher', () => {
    const dispatcher = new Dispatcher({ value: 0 }, counterRegistry())

    expectTypeOf(dispatcher.history()).toEqualTypeOf<readonly HistoryEntry<CounterCommands>[]>()
  })
})

interface Tally {
  total: number
  label?: string
}

interface TallyCommands {
  add: { amount: number; label?: string }
}

/** Adds to the total, so that two commands in a row are not the same as the last one alone. */
const addHandler: CommandHandler<Tally, TallyCommands['add']> = {
  apply(state, { amount, label }) {
    state.total += amount
    if (label !== undefined) state.label = label
  },
}

function add(
  params: TallyCommands['add'],
): CommandOf<TallyCommands> & LegacyCoalescing<TallyCommands> {
  return {
    type: 'add',
    params,
    description: `add ${params.amount}`,
    coalesceWith: () => add(params),
  }
}

describe('a merged step whose commands build on each other', () => {
  it('is redone to the state after its last command, with each value that any of them set', () => {
    const state: Tally = { total: 0 }
    const registry = new CommandRegistry<Tally, TallyCommands>().register('add', addHandler)
    const dispatcher = new Dispatcher(state, registry)
    dispatcher.dispatch(add({ amount: 1, label: 'boards' }))
    dispatcher.dispatch(add({ amount: 2 }))

    dispatcher.undo()
    expect(state).toEqual({ total: 0 })
    dispatcher.redo()

    expect(state).toEqual({ total: 3, label: 'boards' })
  })
})

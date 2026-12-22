import { describe, expect, it } from 'vitest'
import { NO_CHANGES, type ChangeSet } from './change-set'
import type { CommandHandler, CommandOf } from './command'
import { CommandRegistry } from './command-registry'
import { Dispatcher } from './dispatcher'

interface Counter {
  count: number
}

interface CounterCommands {
  set: { value: number }
}

const setHandler: CommandHandler<Counter, { value: number }> = {
  apply(state, params) {
    state.count = params.value
  },
}

function setCount(value: number): CommandOf<CounterCommands, 'set'> {
  return { type: 'set', params: { value }, description: `set ${value}` }
}

const READING_FAULT = new Error('A list that the reader cannot read')

/** A dispatcher whose reader of change sets fails while `unreadable.now` is true. */
function counterDispatcher(unreadable: { now: boolean }) {
  const state: Counter = { count: 0 }
  const registry = new CommandRegistry<Counter, CounterCommands>().register('set', setHandler)
  const readChanges = (): ChangeSet => {
    if (unreadable.now) throw READING_FAULT
    return { ...NO_CHANGES, parts: ['count'] }
  }
  return { state, dispatcher: new Dispatcher(state, registry, { readChanges }) }
}

function thrownBy(run: () => unknown): Error {
  try {
    run()
  } catch (error) {
    if (error instanceof Error) return error
  }
  throw new Error('expected the call to throw an error')
}

describe('a command whose change set cannot be read', () => {
  it('is thrown like a failed command and leaves the document, the undo list, and the redo list as they were', () => {
    const unreadable = { now: false }
    const { state, dispatcher } = counterDispatcher(unreadable)
    dispatcher.dispatch(setCount(1))
    dispatcher.dispatch(setCount(2))
    dispatcher.undo()
    const historyBefore = dispatcher.history()
    unreadable.now = true

    const thrown = thrownBy(() => dispatcher.dispatch(setCount(3)))

    expect(thrown.message).toBe('Command "set" failed and was rolled back')
    expect(thrown.cause).toBe(READING_FAULT)
    expect(state.count).toBe(1)
    expect(dispatcher.history()).toEqual(historyBefore)
    expect(dispatcher.canUndo()).toBe(true)
    expect(dispatcher.canRedo()).toBe(true)
  })
})

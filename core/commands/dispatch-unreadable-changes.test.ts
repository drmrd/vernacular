import { describe, expect, it } from 'vitest'
import { NO_CHANGES, type ChangeSet } from './change-set'
import type { CommandHandler, CommandOf, LegacyCoalescing } from './command'
import { CommandRegistry } from './command-registry'
import { Dispatcher } from './dispatcher'
import type { DocumentPatch } from './document-patch'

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

/** A `set` that merges into the step before it, as a command of a continuous gesture does. */
function mergingSetCount(
  value: number,
): CommandOf<CounterCommands, 'set'> & LegacyCoalescing<CounterCommands> {
  return { ...setCount(value), coalesceWith: () => setCount(value) }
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

/**
 * A dispatcher whose reader fails only for the patch of a merge: the count goes from 0 to 3 only
 * when a step that took it from 0 to 1 absorbs the command that took it from 1 to 3.
 */
function counterDispatcherFailingOnMerge() {
  const state: Counter = { count: 0 }
  const registry = new CommandRegistry<Counter, CounterCommands>().register('set', setHandler)
  const readChanges = (patch: DocumentPatch): ChangeSet => {
    const [slice] = patch
    const merged =
      slice?.before.present &&
      slice.before.value === 0 &&
      slice.after.present &&
      slice.after.value === 3
    if (merged) throw READING_FAULT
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

  it('keeps the redo list when only the merge into the newest step cannot be read', () => {
    const { state, dispatcher } = counterDispatcherFailingOnMerge()
    dispatcher.dispatch(setCount(1))
    dispatcher.dispatch(setCount(2))
    dispatcher.undo()
    const historyBefore = dispatcher.history()

    const thrown = thrownBy(() => dispatcher.dispatch(mergingSetCount(3)))

    expect(thrown.cause).toBe(READING_FAULT)
    expect(state.count).toBe(1)
    expect(dispatcher.history()).toEqual(historyBefore)
    expect(dispatcher.canRedo()).toBe(true)
  })
})

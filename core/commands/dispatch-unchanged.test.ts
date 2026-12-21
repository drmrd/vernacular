import { describe, expect, it } from 'vitest'
import { NO_CHANGES } from './change-set'
import type { CommandHandler, CommandOf } from './command'
import { CommandRegistry } from './command-registry'
import { Dispatcher } from './dispatcher'

interface Shelf {
  count: number
  items: number[]
}

interface ShelfCommands {
  set: { value: number }
  nothing: Record<string, never>
  sameCount: Record<string, never>
  sameItemsInNewArray: Record<string, never>
}

const setHandler: CommandHandler<Shelf, { value: number }> = {
  apply(state, params) {
    state.count = params.value
  },
}
const nothingHandler: CommandHandler<Shelf, Record<string, never>> = {
  apply() {},
}
const sameCountHandler: CommandHandler<Shelf, Record<string, never>> = {
  apply(state) {
    state.count = state.count + 0
  },
}
const sameItemsHandler: CommandHandler<Shelf, Record<string, never>> = {
  apply(state) {
    state.items = [...state.items]
  },
}

function shelfRegistry(): CommandRegistry<Shelf, ShelfCommands> {
  return new CommandRegistry<Shelf, ShelfCommands>()
    .register('set', setHandler)
    .register('nothing', nothingHandler)
    .register('sameCount', sameCountHandler)
    .register('sameItemsInNewArray', sameItemsHandler)
}

function setCount(value: number): CommandOf<ShelfCommands, 'set'> {
  return { type: 'set', params: { value }, description: `set ${value}` }
}

function command(type: 'nothing' | 'sameCount' | 'sameItemsInNewArray'): CommandOf<ShelfCommands> {
  return { type, params: {}, description: type }
}

function shelf(): Shelf {
  return { count: 3, items: [1, 2, 3] }
}

const NO_EFFECT = [
  ['assigns nothing', 'nothing'],
  ['assigns the number that is already there', 'sameCount'],
  ['assigns a new array with the same items', 'sameItemsInNewArray'],
] as const

describe('a dispatch that leaves the document as it was', () => {
  it.each(NO_EFFECT)('is unchanged when the handler %s', (_what, type) => {
    const state = shelf()
    const items = state.items
    const dispatcher = new Dispatcher<Shelf, ShelfCommands>(state, shelfRegistry())

    const outcome = dispatcher.dispatch(command(type))

    expect(outcome).toEqual({ status: 'unchanged' })
    expect(dispatcher.history()).toHaveLength(0)
    expect(dispatcher.canUndo()).toBe(false)
    expect(state.items).toBe(items)
  })

  it.each(NO_EFFECT)('keeps the redo stack when the handler %s', (_what, type) => {
    const state = shelf()
    const dispatcher = new Dispatcher<Shelf, ShelfCommands>(state, shelfRegistry())
    dispatcher.dispatch(setCount(9))
    dispatcher.undo()

    dispatcher.dispatch(command(type))

    expect(dispatcher.canRedo()).toBe(true)
    dispatcher.redo()
    expect(state.count).toBe(9)
  })

  it('puts the slices back when the reader finds no change in a patch that has differences', () => {
    const state = shelf()
    const dispatcher = new Dispatcher<Shelf, ShelfCommands>(state, shelfRegistry(), {
      readChanges: () => NO_CHANGES,
    })

    const outcome = dispatcher.dispatch(setCount(9))

    expect(outcome).toEqual({ status: 'unchanged' })
    expect(state).toEqual(shelf())
    expect(dispatcher.history()).toHaveLength(0)
  })

  it('keeps the earlier step and the redo stack that follow an undo when it changes nothing', () => {
    const state = shelf()
    const dispatcher = new Dispatcher<Shelf, ShelfCommands>(state, shelfRegistry())
    dispatcher.dispatch(setCount(4))
    dispatcher.dispatch(setCount(5))
    dispatcher.undo()

    const outcome = dispatcher.dispatch(command('nothing'))

    expect(outcome).toEqual({ status: 'unchanged' })
    expect(dispatcher.history()).toHaveLength(1)
    expect(dispatcher.canRedo()).toBe(true)
  })
})

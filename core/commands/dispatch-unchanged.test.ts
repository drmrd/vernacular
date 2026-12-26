import { describe, expect, it } from 'vitest'
import { NO_CHANGES } from './change-set'
import type { CommandHandler, CommandOf } from './command'
import { CommandRegistry } from './command-registry'
import type { DispatchOutcome } from './dispatch-outcome'
import { Dispatcher } from './dispatcher'
import { createProjectPalette, removeProjectPalette } from './handlers/palette-commands'
import { renameProject } from './handlers/project-commands'
import { dispatcherFor, twoLoopsWithoutRecords } from './testing/room-record-fixtures'

interface Tag {
  a?: number | undefined
  b?: number | undefined
}

interface Shelf {
  count: number
  items: number[]
  tags: Tag[]
  slots: (number | undefined)[]
  extras?: number[] | undefined
}

type Contents = Partial<Pick<Shelf, 'tags' | 'slots' | 'extras'>>

interface ShelfCommands {
  set: { value: number }
  nothing: Record<string, never>
  sameCount: Record<string, never>
  sameItemsInNewArray: Record<string, never>
  noExtras: Record<string, never>
  put: Contents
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

const noExtrasHandler: CommandHandler<Shelf, Record<string, never>> = {
  apply(state) {
    state.extras = undefined
  },
}

const putHandler: CommandHandler<Shelf, Contents> = {
  apply(state, params) {
    Object.assign(state, params)
  },
}

function shelfRegistry(): CommandRegistry<Shelf, ShelfCommands> {
  return new CommandRegistry<Shelf, ShelfCommands>()
    .register('set', setHandler)
    .register('nothing', nothingHandler)
    .register('sameCount', sameCountHandler)
    .register('sameItemsInNewArray', sameItemsHandler)
    .register('noExtras', noExtrasHandler)
    .register('put', putHandler)
}

function setCount(value: number): CommandOf<ShelfCommands, 'set'> {
  return { type: 'set', params: { value }, description: `set ${value}` }
}

type NoParams = 'nothing' | 'sameCount' | 'sameItemsInNewArray' | 'noExtras'

function command(type: NoParams): CommandOf<ShelfCommands> {
  return { type, params: {}, description: type }
}

function shelf(contents: Contents = {}): Shelf {
  return { count: 3, items: [1, 2, 3], tags: [], slots: [], ...contents }
}

function put(contents: Contents): CommandOf<ShelfCommands, 'put'> {
  return { type: 'put', params: contents, description: 'put' }
}

const NO_EFFECT = [
  ['assigns nothing', 'nothing'],
  ['assigns the number that is already there', 'sameCount'],
  ['assigns a new array with the same items', 'sameItemsInNewArray'],
  ['puts no value under a top-level key that the document does not have', 'noExtras'],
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
    expect(state).toStrictEqual(shelf())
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

const SAME_WITH_OTHER_KEYS: readonly (readonly [string, Tag, Tag])[] = [
  ['gains a key with no value', { a: 1 }, { a: 1, b: undefined }],
  ['loses a key with no value', { a: 1, b: undefined }, { a: 1 }],
]

const CHANGED_CONTENTS: readonly (readonly [string, Contents, Contents])[] = [
  ['holds its value under another key', { tags: [{ a: 1 }] }, { tags: [{ b: 1 }] }],
  ['gets a value under a key with none', { tags: [{ a: undefined }] }, { tags: [{ a: 1 }] }],
  ['loses the value of a key', { tags: [{ a: 1 }] }, { tags: [{ a: undefined }] }],
  ['gains a list item with no value', { slots: [] }, { slots: [undefined] }],
  ['changes one of the two items of a list', { slots: [1, 2] }, { slots: [1, 3] }],
  ['gets an empty list under a top-level key it does not have', {}, { extras: [] }],
  ['loses the list under a top-level key', { extras: [1] }, { extras: undefined }],
]

describe('a dispatch compared over keys and list items', () => {
  it.each(SAME_WITH_OTHER_KEYS)('is unchanged when a record %s', (_what, from, to) => {
    const state = shelf({ tags: [from] })
    const dispatcher = new Dispatcher<Shelf, ShelfCommands>(state, shelfRegistry())

    const outcome = dispatcher.dispatch(put({ tags: [to] }))

    expect(outcome).toEqual({ status: 'unchanged' })
    expect(dispatcher.history()).toHaveLength(0)
    expect(state.tags).toStrictEqual([from])
  })

  it.each(CHANGED_CONTENTS)('is one step when the shelf %s', (_what, from, to) => {
    const state = shelf(from)
    const dispatcher = new Dispatcher<Shelf, ShelfCommands>(state, shelfRegistry())

    const outcome = dispatcher.dispatch(put(to))

    expect(outcome).toMatchObject({ status: 'applied' })
    expect(dispatcher.history()).toHaveLength(1)
    expect(state).toStrictEqual(shelf(to))
  })
})

type Attempt = (dispatcher: ReturnType<typeof dispatcherFor>) => DispatchOutcome

const NO_PALETTE_LEFT: readonly (readonly [string, Attempt])[] = [
  [
    'a removal of a palette that is not there',
    (dispatcher) => dispatcher.dispatch(removeProjectPalette('none')),
  ],
  [
    'a transaction that creates a palette and removes it again',
    (dispatcher) =>
      dispatcher.transact('Try a palette', [
        createProjectPalette({ id: 'tried', name: 'Tried' }),
        removeProjectPalette('tried'),
      ]),
  ],
]

describe('a project with no palettes', () => {
  it.each(NO_PALETTE_LEFT)('is unchanged by %s, and keeps redo', (_what, attempt) => {
    const project = twoLoopsWithoutRecords()
    const dispatcher = dispatcherFor(project)
    dispatcher.dispatch(renameProject('Cottage'))
    dispatcher.undo()
    const before = structuredClone(project)

    const outcome = attempt(dispatcher)

    expect(outcome).toEqual({ status: 'unchanged' })
    expect(dispatcher.history()).toHaveLength(0)
    expect(dispatcher.canRedo()).toBe(true)
    expect(project).toStrictEqual(before)
  })
})

import { describe, expect, it } from 'vitest'
import { requireRule } from '../model/require-rule'
import { assertPositiveLength } from '../units/length-bounds'
import type { CommandHandler, CommandOf } from './command'
import { CommandRegistry } from './command-registry'
import { Dispatcher } from './dispatcher'
import { rejectionOfOutcome } from './testing/outcome-of'

interface Shelf {
  count: number
  items: readonly number[]
  label?: string
}

interface ShelfCommands {
  set: { value: number }
  limit: { value: number }
  thin: { widthMm: number }
}

const SET: CommandHandler<Shelf, { value: number }> = {
  apply(shelf, { value }) {
    shelf.count = value
  },
}

/** Changes three slices, then breaks a rule that has no detail. */
const LIMIT: CommandHandler<Shelf, { value: number }> = {
  apply(shelf, { value }) {
    shelf.count = value
    shelf.items = [...shelf.items, value]
    shelf.label = 'over the limit'
    requireRule(value <= 10, 'roof/pitch-range', 'The count must be at most 10.')
  },
}

const THIN: CommandHandler<Shelf, { widthMm: number }> = {
  apply(shelf, { widthMm }) {
    shelf.count = -1
    assertPositiveLength(widthMm, 'Width')
  },
}

function set(value: number): CommandOf<ShelfCommands, 'set'> {
  return { type: 'set', params: { value }, description: `set ${value}` }
}

function limit(value: number): CommandOf<ShelfCommands, 'limit'> {
  return { type: 'limit', params: { value }, description: `limit ${value}` }
}

function thin(widthMm: number): CommandOf<ShelfCommands, 'thin'> {
  return { type: 'thin', params: { widthMm }, description: `thin ${widthMm}` }
}

/** A shelf with one step to undo and one to redo, so that a refusal has history to leave alone. */
function shelfInTheMiddleOfItsHistory() {
  const shelf: Shelf = { count: 0, items: [1, 2] }
  const registry = new CommandRegistry<Shelf, ShelfCommands>()
    .register('set', SET)
    .register('limit', LIMIT)
    .register('thin', THIN)
  const dispatcher = new Dispatcher(shelf, registry)
  dispatcher.dispatch(set(3))
  dispatcher.dispatch(set(4))
  dispatcher.undo()
  return { shelf, dispatcher }
}

describe('a command that breaks a rule', () => {
  it('returns the rejected outcome with the name, the message, and the detail of the rule', () => {
    const { dispatcher } = shelfInTheMiddleOfItsHistory()

    const outcome = dispatcher.dispatch(limit(11))

    expect(outcome).toEqual({
      status: 'rejected',
      rejection: {
        rule: 'roof/pitch-range',
        message: 'The count must be at most 10.',
        detail: null,
      },
    })
  })

  it('returns the rule and the detail of a length that is out of range', () => {
    const { dispatcher } = shelfInTheMiddleOfItsHistory()

    const outcome = dispatcher.dispatch(thin(0))

    expect(rejectionOfOutcome(outcome)).toEqual({
      rule: 'length/positive',
      message: 'Width must be a positive length up to 100 m',
      detail: { label: 'Width', valueMm: 0 },
    })
  })

  it('leaves each slice as the same value and adds no key, however many the handler changed', () => {
    const { shelf, dispatcher } = shelfInTheMiddleOfItsHistory()
    const { items } = shelf

    dispatcher.dispatch(limit(11))

    expect(shelf.items).toBe(items)
    expect(shelf.count).toBe(3)
    expect(Object.keys(shelf)).toEqual(['count', 'items'])
  })

  it('leaves the steps that can be undone and redone as they were', () => {
    const { shelf, dispatcher } = shelfInTheMiddleOfItsHistory()
    const historyBefore = dispatcher.history().map((entry) => entry.description)

    dispatcher.dispatch(limit(11))
    dispatcher.dispatch(thin(0))

    expect(dispatcher.history().map((entry) => entry.description)).toEqual(historyBefore)
    expect(dispatcher.canRedo()).toBe(true)
    dispatcher.redo()
    expect(shelf.count).toBe(4)
    dispatcher.undo()
    dispatcher.undo()
    expect(shelf.count).toBe(0)
  })

  it('does not throw, and the next command after the refusal is applied', () => {
    const { shelf, dispatcher } = shelfInTheMiddleOfItsHistory()

    expect(() => dispatcher.dispatch(limit(11))).not.toThrow()
    const outcome = dispatcher.dispatch(limit(7))

    expect(outcome.status).toBe('applied')
    expect(shelf.count).toBe(7)
  })
})

import { describe, expect, it } from 'vitest'
import { listed, listing } from './testing/listed-changes'
import { rejectionOfOutcome } from './testing/outcome-of'
import { append, limit, set, shelf, shelfDispatcher } from './testing/shelf-fixture'

describe('a group of commands applied with transact', () => {
  it('is one history entry with its own description and every command in order', () => {
    const state = shelf()
    const dispatcher = shelfDispatcher(state)
    const group = [set(5), append(4)]

    const outcome = dispatcher.transact('Arrange the shelf', group)

    expect(dispatcher.history()).toHaveLength(1)
    expect(dispatcher.history()[0]?.description).toBe('Arrange the shelf')
    expect(dispatcher.history()[0]?.commands).toEqual(group)
    expect(state).toEqual({ count: 5, items: [1, 2, 4] })
    expect(outcome.status === 'applied' && listed(outcome.changes)).toEqual(
      listing({ parts: ['count', 'items'] }),
    )
  })

  it('is taken back by one undo and brought back by one redo', () => {
    const state = shelf()
    const dispatcher = shelfDispatcher(state)
    dispatcher.transact('Arrange the shelf', [set(5), append(4)])

    dispatcher.undo()
    expect(state).toEqual({ count: 0, items: [1, 2] })
    expect(dispatcher.canUndo()).toBe(false)

    dispatcher.redo()
    expect(state).toEqual({ count: 5, items: [1, 2, 4] })
  })

  it('clears the redo stack, as any new edit does', () => {
    const dispatcher = shelfDispatcher()
    dispatcher.dispatch(set(1))
    dispatcher.undo()

    dispatcher.transact('Arrange the shelf', [set(5)])

    expect(dispatcher.canRedo()).toBe(false)
  })

  it('is unchanged and adds no entry when the group ends where it began', () => {
    const dispatcher = shelfDispatcher()

    const outcome = dispatcher.transact('Arrange the shelf', [set(5), set(0)])

    expect(outcome).toEqual({ status: 'unchanged' })
    expect(dispatcher.history()).toEqual([])
  })
})

describe('a group of commands with one that breaks a rule', () => {
  function rejectedGroup() {
    const state = shelf()
    const dispatcher = shelfDispatcher(state)
    dispatcher.dispatch(set(1))
    dispatcher.undo()
    const itemsBefore = state.items
    const outcome = dispatcher.transact('Arrange the shelf', [set(5), append(4), limit(11)])
    return { state, dispatcher, itemsBefore, outcome }
  }

  it('returns the rejection of the rule', () => {
    const { outcome } = rejectedGroup()

    expect(rejectionOfOutcome(outcome).rule).toBe('roof/pitch-range')
  })

  it('restores the document, slice for slice, and adds no entry', () => {
    const { state, dispatcher, itemsBefore } = rejectedGroup()

    expect(state).toEqual({ count: 0, items: [1, 2] })
    expect(state.items).toBe(itemsBefore)
    expect(dispatcher.history()).toHaveLength(0)
  })

  it('keeps the redo stack', () => {
    const { dispatcher } = rejectedGroup()

    expect(dispatcher.canRedo()).toBe(true)
  })
})

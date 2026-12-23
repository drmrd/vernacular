import { describe, expect, it } from 'vitest'
import { append, set, shelf, shelfDispatcher } from './testing/shelf-fixture'

describe('the committed document of a dispatcher', () => {
  it('is the document itself while no transaction is open', () => {
    const state = shelf()
    const dispatcher = shelfDispatcher(state)

    expect(dispatcher.committed()).toBe(state)

    dispatcher.dispatch(set(4))
    expect(dispatcher.committed()).toBe(state)
  })

  it('is a copy that no step changes while a transaction is open', () => {
    const state = shelf()
    const itemsBefore = state.items
    const dispatcher = shelfDispatcher(state)
    const transaction = dispatcher.begin('Arrange the shelf')

    transaction.dispatch(set(5))
    transaction.dispatch(append(9))

    const committed = dispatcher.committed()
    expect(committed).not.toBe(state)
    expect(committed).toEqual({ count: 0, items: [1, 2] })
    expect(committed.items).toBe(itemsBefore)
    expect(state).toEqual({ count: 5, items: [1, 2, 9] })
  })

  it('is the document itself again after a commit and after a discard', () => {
    const state = shelf()
    const dispatcher = shelfDispatcher(state)
    dispatcher.begin('Committed').commit()
    expect(dispatcher.committed()).toBe(state)

    const discarded = dispatcher.begin('Discarded')
    discarded.dispatch(set(5))
    discarded.discard()

    expect(dispatcher.committed()).toBe(state)
  })

  it('shows the commit in the copy that a later transaction takes', () => {
    const state = shelf()
    const dispatcher = shelfDispatcher(state)
    const first = dispatcher.begin('First')
    first.dispatch(set(5))
    first.commit()

    dispatcher.begin('Second').dispatch(set(8))

    expect(dispatcher.committed().count).toBe(5)
    expect(state.count).toBe(8)
  })
})

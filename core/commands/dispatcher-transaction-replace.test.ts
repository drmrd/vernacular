import { describe, expect, it } from 'vitest'
import { listed, listing } from './testing/listed-changes'
import { append, set, shelf, shelfDispatcher } from './testing/shelf-fixture'

function openTransaction() {
  const state = shelf()
  const itemsBefore = state.items
  const dispatcher = shelfDispatcher(state)
  const transaction = dispatcher.begin('Move the shelf')
  return { state, itemsBefore, dispatcher, transaction }
}

describe('replacing the content of a transaction', () => {
  it('starts from the committed document, so no earlier step stays in the document', () => {
    const { state, itemsBefore, transaction } = openTransaction()
    transaction.dispatch(set(5))
    transaction.dispatch(append(9))

    transaction.replace([set(3)])

    expect(state.count).toBe(3)
    expect(state.items).toBe(itemsBefore)
  })

  it('commits as one entry that holds only the commands of the last replace', () => {
    const { dispatcher, transaction } = openTransaction()
    transaction.dispatch(set(5))
    transaction.replace([set(4)])
    const last = [set(3), append(9)]
    transaction.replace(last)

    transaction.commit()

    expect(dispatcher.history()).toHaveLength(1)
    expect(dispatcher.history()[0]?.commands).toEqual(last)
    expect(dispatcher.history()[0]?.description).toBe('Move the shelf')
  })

  it('keeps in the entry only the commands of a replace that changed the document', () => {
    const { dispatcher, transaction } = openTransaction()
    const changing = append(9)

    transaction.replace([set(0), changing])
    transaction.commit()

    expect(dispatcher.history()[0]?.commands).toEqual([changing])
  })

  it('returns the changes from the document before the call to the document after it', () => {
    const { transaction } = openTransaction()
    transaction.dispatch(set(5))

    const outcome = transaction.replace([set(5), append(9)])

    expect(outcome.status).toBe('applied')
    expect(outcome.status === 'applied' && listed(outcome.changes)).toEqual(
      listing({ parts: ['items'] }),
    )
  })

  it('returns the changes of a replace with no command as the way back to the committed document', () => {
    const { state, itemsBefore, transaction } = openTransaction()
    transaction.dispatch(set(5))
    transaction.dispatch(append(9))

    const outcome = transaction.replace([])

    expect(outcome.status === 'applied' && listed(outcome.changes)).toEqual(
      listing({ parts: ['count', 'items'] }),
    )
    expect(state).toEqual({ count: 0, items: itemsBefore })
  })

  it('is unchanged when the commands give the document it already shows', () => {
    const { transaction } = openTransaction()
    transaction.replace([set(5)])

    expect(transaction.replace([set(5)])).toEqual({ status: 'unchanged' })
    expect(transaction.isOpen()).toBe(true)
  })
})

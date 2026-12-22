import { describe, expect, it } from 'vitest'
import type { SliceChange } from './document-patch'
import { listed, listing } from './testing/listed-changes'
import { append, set, shelf, shelfDispatcher } from './testing/shelf-fixture'

function holding(value: unknown) {
  return { present: true, value } as const
}

function byKey(a: SliceChange, b: SliceChange): number {
  return a.key.localeCompare(b.key)
}

/** A transaction of three commands: a count, then two items. */
function threeSteps() {
  const state = shelf()
  const dispatcher = shelfDispatcher(state)
  const transaction = dispatcher.begin('Arrange the shelf')
  const commands = [set(5), append(4), append(5)]
  const outcomes = commands.map((command) => transaction.dispatch(command))
  return { state, dispatcher, transaction, commands, outcomes }
}

describe('a transaction of three commands', () => {
  it('changes the document with each command and adds no history entry before the commit', () => {
    const { state, dispatcher, outcomes } = threeSteps()

    expect(state).toEqual({ count: 5, items: [1, 2, 4, 5] })
    expect(outcomes.map((outcome) => outcome.status)).toEqual(['applied', 'applied', 'applied'])
    expect(dispatcher.history()).toEqual([])
  })

  it('tells each step what that step changed', () => {
    const { outcomes } = threeSteps()

    const stepParts = outcomes.map((outcome) =>
      outcome.status === 'applied' ? outcome.changes.parts : [],
    )

    expect(stepParts).toEqual([['count'], ['items'], ['items']])
  })

  it('adds one entry at the commit, with the three commands, the folded patch, and the total changes', () => {
    const { state, dispatcher, transaction, commands } = threeSteps()
    const itemsBefore = [1, 2]

    const outcome = transaction.commit()

    const [entry] = dispatcher.history()
    expect(dispatcher.history()).toHaveLength(1)
    expect(entry?.description).toBe('Arrange the shelf')
    expect(entry?.commands).toEqual(commands)
    expect([...(entry?.patch ?? [])].sort(byKey)).toEqual([
      { key: 'count', before: holding(0), after: holding(5) },
      { key: 'items', before: holding(itemsBefore), after: holding(state.items) },
    ])
    expect(listed(entry!.changes)).toEqual(listing({ parts: ['count', 'items'] }))
    expect(outcome).toEqual({ status: 'applied', changes: entry!.changes })
    expect(transaction.isOpen()).toBe(false)
  })

  it('is taken back by one undo that restores the document from before the first command', () => {
    const { state, dispatcher, transaction } = threeSteps()
    const itemsBefore = [1, 2]
    transaction.commit()

    const outcome = dispatcher.undo()

    expect(outcome.status).toBe('applied')
    expect(state).toEqual({ count: 0, items: itemsBefore })
    expect(dispatcher.canUndo()).toBe(false)
    expect(dispatcher.canRedo()).toBe(true)
  })

  it('leaves a plain dispatch after the commit to apply and record its own undo step', () => {
    const { state, dispatcher, transaction } = threeSteps()
    transaction.commit()

    const outcome = dispatcher.dispatch(set(9))

    expect(outcome.status).toBe('applied')
    expect(state.count).toBe(9)
    expect(dispatcher.history().map((entry) => entry.commands)).toEqual([
      [set(5), append(4), append(5)],
      [set(9)],
    ])
  })
})

describe('a step that changes nothing in a transaction', () => {
  it('is unchanged, and leaves nothing to undo on an empty history', () => {
    const dispatcher = shelfDispatcher()
    const transaction = dispatcher.begin('Arrange the shelf')

    const outcome = transaction.dispatch(set(0))

    expect(outcome).toEqual({ status: 'unchanged' })
    expect(dispatcher.canUndo()).toBe(false)
  })
})

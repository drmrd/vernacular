import { describe, expect, it } from 'vitest'
import { reverseChangeSet } from './change-set'
import { CommandRegistry } from './command-registry'
import { Dispatcher, type DispatcherOptions } from './dispatcher'
import type { HistoryEntry } from './history-entry'
import { append, set, shelf, shelfRegistry, type ShelfCommands } from './testing/shelf-fixture'

type Step = HistoryEntry<ShelfCommands>

/** A shelf, which has two top-level keys, after three steps. */
function threeSteps(options?: DispatcherOptions) {
  const state = shelf()
  const dispatcher = new Dispatcher(state, shelfRegistry(), options)
  const snapshots = [{ ...state }]
  for (const command of [set(5), append(3), append(4)]) {
    dispatcher.dispatch(command)
    snapshots.push({ ...state })
  }
  return { state, dispatcher, snapshots }
}

type ThreeSteps = ReturnType<typeof threeSteps>

function newestStanding(dispatcher: ThreeSteps['dispatcher']): Step {
  const step = dispatcher.standingStep()
  if (step === undefined) throw new Error('expected a step that stands')
  return step
}

function revertNewest(dispatcher: ThreeSteps['dispatcher']) {
  return dispatcher.revert(newestStanding(dispatcher))
}

/** The very values, and not equal copies of them. */
function expectSlicesOf(state: object, snapshot: object): void {
  expect(Object.keys(state)).toEqual(Object.keys(snapshot))
  for (const [key, value] of Object.entries(snapshot)) {
    expect(Reflect.get(state, key)).toBe(value)
  }
}

describe('taking back the newest step', () => {
  it('puts the state back as it was before the step and records that as a new step', () => {
    const { state, dispatcher, snapshots } = threeSteps()
    const third = dispatcher.history()[2]!

    const outcome = revertNewest(dispatcher)

    expect(outcome).toEqual({ status: 'applied', changes: reverseChangeSet(third.changes) })
    expectSlicesOf(state, snapshots[2]!)
    expect(dispatcher.history()).toHaveLength(4)
    const taken = dispatcher.history()[3]!
    expect(taken.reverts).toBe(third)
    expect(taken).toEqual({
      description: 'Revert: append 4',
      commands: [],
      patch: third.patch.map(({ key, before, after }) => ({ key, before: after, after: before })),
      changes: reverseChangeSet(third.changes),
      reverts: third,
    })
  })

  it('is undone to the very values the step left, and redone', () => {
    const { state, dispatcher, snapshots } = threeSteps()
    revertNewest(dispatcher)

    dispatcher.undo()
    expectSlicesOf(state, snapshots[3]!)
    dispatcher.redo()
    expectSlicesOf(state, snapshots[2]!)
  })

  it('takes two steps back one after the other, and each undo changes one of them', () => {
    const { state, dispatcher, snapshots } = threeSteps()
    revertNewest(dispatcher)
    revertNewest(dispatcher)
    expectSlicesOf(state, snapshots[1]!)

    for (const index of [2, 3, 2, 1]) {
      dispatcher.undo()
      expectSlicesOf(state, snapshots[index]!)
    }
  })

  it('leaves nothing to redo after an undo, because it is a new change', () => {
    const { dispatcher } = threeSteps()
    dispatcher.undo()

    expect(revertNewest(dispatcher).status).toBe('applied')

    expect(dispatcher.canRedo()).toBe(false)
    expect(dispatcher.redo()).toEqual({ status: 'unchanged' })
  })

  it('removes a key that the step added, and undo brings the key back', () => {
    const state: { label?: string } = {}
    const registry = new CommandRegistry<typeof state, { label: { text: string } }>().register(
      'label',
      {
        apply(draft, { text }) {
          draft.label = text
        },
      },
    )
    const dispatcher = new Dispatcher(state, registry)
    dispatcher.dispatch({ type: 'label', params: { text: 'oak' }, description: 'label oak' })

    dispatcher.revert(dispatcher.standingStep()!)
    expect(Object.keys(state)).toEqual([])
    dispatcher.undo()
    expect(state).toEqual({ label: 'oak' })
  })

  it('records a step that survives a structured clone', () => {
    const { dispatcher } = threeSteps()
    revertNewest(dispatcher)
    const taken = dispatcher.history()[3]!

    expect(taken.reverts).toBeDefined()
    expect(structuredClone(taken)).toEqual(taken)
  })
})

describe('the newest step that stands', () => {
  it('is the newest step, then the one beneath after a revert, then the reverted one again', () => {
    const { dispatcher } = threeSteps()
    const [, second, third] = dispatcher.history()
    expect(dispatcher.standingStep()).toBe(third)

    revertNewest(dispatcher)
    expect(dispatcher.standingStep()).toBe(second)

    dispatcher.undo()
    expect(dispatcher.standingStep()).toBe(third)
  })

  it('is the same entry as before after an undo and a redo of a plain step', () => {
    const { dispatcher } = threeSteps()
    const third = dispatcher.history()[2]

    dispatcher.undo()
    dispatcher.redo()

    expect(dispatcher.standingStep()).toBe(third)
  })

  it('passes over every step that was taken back and every step that took one back', () => {
    const dispatcher = new Dispatcher(shelf(), shelfRegistry())
    dispatcher.dispatch(set(1))
    dispatcher.dispatch(set(2))
    revertNewest(dispatcher)
    dispatcher.dispatch(set(3))
    revertNewest(dispatcher)

    expect(dispatcher.standingStep()).toBe(dispatcher.history()[0])
  })

  it('is none with an empty history', () => {
    expect(new Dispatcher(shelf(), shelfRegistry()).standingStep()).toBeUndefined()
  })

  it('is none once every step was taken back, so the first one is not taken back twice', () => {
    const { dispatcher } = threeSteps()
    const first = dispatcher.history()[0]!
    revertNewest(dispatcher)
    revertNewest(dispatcher)
    revertNewest(dispatcher)

    expect(dispatcher.standingStep()).toBeUndefined()
    expect(dispatcher.revert(first)).toEqual({ status: 'unchanged' })
    expect(dispatcher.history()).toHaveLength(6)
  })

  it('is none when the history keeps a step that takes back a step it no longer holds', () => {
    const dispatcher = new Dispatcher(shelf(), shelfRegistry(), { maxHistory: 3 })
    dispatcher.dispatch(set(1))
    dispatcher.dispatch(set(2))
    revertNewest(dispatcher)
    dispatcher.dispatch(set(3))
    revertNewest(dispatcher)

    expect(dispatcher.history()).toHaveLength(3)
    expect(dispatcher.standingStep()).toBeUndefined()
  })

  it('is none when the step that was taken back has left the history', () => {
    const { state, dispatcher, snapshots } = threeSteps({ maxHistory: 1 })

    expect(revertNewest(dispatcher).status).toBe('applied')

    expect(dispatcher.standingStep()).toBeUndefined()
    dispatcher.undo()
    expectSlicesOf(state, snapshots[3]!)
  })
})

/** Each leaves a step to redo, and names a step that is not the newest one standing. */
const REFUSED: readonly (readonly [string, (steps: ThreeSteps) => Step])[] = [
  [
    'a step beneath the newest one',
    ({ dispatcher }) => {
      const first = dispatcher.history()[0]!
      dispatcher.undo()
      return first
    },
  ],
  [
    'a step that was undone',
    ({ dispatcher }) => {
      const third = dispatcher.history()[2]!
      dispatcher.undo()
      return third
    },
  ],
  [
    'a step that was taken back already',
    ({ dispatcher }) => {
      const third = dispatcher.history()[2]!
      revertNewest(dispatcher)
      revertNewest(dispatcher)
      dispatcher.undo()
      return third
    },
  ],
  [
    'a step that takes a step back',
    ({ dispatcher }) => {
      revertNewest(dispatcher)
      revertNewest(dispatcher)
      dispatcher.undo()
      return dispatcher.history()[3]!
    },
  ],
]

describe('a revert that is refused', () => {
  it.each(REFUSED)('leaves all as it was for %s', (_name, arrange) => {
    const steps = threeSteps()
    const { state, dispatcher } = steps
    const step = arrange(steps)
    const before = { state: { ...state }, history: [...dispatcher.history()] }

    expect(dispatcher.revert(step)).toEqual({ status: 'unchanged' })

    expectSlicesOf(state, before.state)
    expect(dispatcher.history()).toEqual(before.history)
    expect(dispatcher.canRedo()).toBe(true)
    expect(dispatcher.redo().status).toBe('applied')
  })
})

describe('a revert while a transaction is open', () => {
  it('has no standing step and is refused once the transaction holds a step', () => {
    const { state, dispatcher } = threeSteps()
    const third = dispatcher.history()[2]!
    const transaction = dispatcher.begin('Arrange the shelf')
    transaction.dispatch(set(9))

    expect(dispatcher.standingStep()).toBeUndefined()
    expect(dispatcher.revert(third)).toEqual({ status: 'unchanged' })
    expect(transaction.isOpen()).toBe(true)
    expect(state.count).toBe(9)
  })

  it('ends a transaction that holds no step and takes the newest step back', () => {
    const { state, dispatcher, snapshots } = threeSteps()
    const transaction = dispatcher.begin('Arrange the shelf')

    expect(revertNewest(dispatcher).status).toBe('applied')

    expect(transaction.isOpen()).toBe(false)
    expectSlicesOf(state, snapshots[2]!)
  })
})

import { describe, expect, it } from 'vitest'
import { NO_CHANGES, reverseChangeSet, type ChangeSet } from './change-set'
import type { CommandHandler, CommandOf, LegacyCoalescing } from './command'
import { CommandRegistry } from './command-registry'
import { Dispatcher, type DispatcherOptions } from './dispatcher'
import { addFloor } from './handlers/project-commands'
import { listed, listing } from './testing/listed-changes'
import { projectDispatcher } from './testing/sample-results'
import { schemaFixture } from './testing/schema-fixture'

interface Counter {
  count: number
}

interface CounterCommands {
  set: { value: number }
  bump: { value: number }
}

type MergingCommand = CommandOf<CounterCommands, 'bump'> & LegacyCoalescing<CounterCommands>

const assign: CommandHandler<Counter, { value: number }> = {
  apply(state, params) {
    state.count = params.value
  },
}

function counterDispatcher(
  count: number,
  options: DispatcherOptions = { readChanges },
): Dispatcher<Counter, CounterCommands> {
  const registry = new CommandRegistry<Counter, CounterCommands>()
    .register('set', assign)
    .register('bump', assign)
  return new Dispatcher({ count }, registry, options)
}

function setCount(value: number): CommandOf<CounterCommands, 'set'> {
  return { type: 'set', params: { value }, description: `set ${value}` }
}

function bump(value: number): MergingCommand {
  return {
    type: 'bump',
    params: { value },
    description: `bump ${value}`,
    coalesceWith: (previous) => (previous.type === 'bump' ? bump(value) : null),
  }
}

/** A change set that creates one element and one floor, so a reversal can be told from a copy. */
const CREATING: ChangeSet = {
  ...NO_CHANGES,
  created: [{ kind: 'thing', id: 'thing-1' }],
  floors: { created: ['floor-1'], changed: [], removed: [] },
}

function readChanges(): ChangeSet {
  return CREATING
}

describe('the outcome of undo and redo', () => {
  it('reports an undo as applied with the reverse of the change set of the step', () => {
    const dispatcher = counterDispatcher(0)
    dispatcher.dispatch(setCount(5))
    const [entry] = dispatcher.history()

    const outcome = dispatcher.undo()

    expect(outcome).toEqual({ status: 'applied', changes: reverseChangeSet(entry!.changes) })
    expect(outcome.status === 'applied' && listed(outcome.changes)).toEqual(
      listing({ removed: ['thing:thing-1'], floorsRemoved: ['floor-1'] }),
    )
  })

  it('reports a redo as applied with the change set of the step', () => {
    const dispatcher = counterDispatcher(0)
    dispatcher.dispatch(setCount(5))
    const [entry] = dispatcher.history()
    dispatcher.undo()

    const outcome = dispatcher.redo()

    expect(outcome).toEqual({ status: 'applied', changes: entry!.changes })
    expect(outcome.status === 'applied' && listed(outcome.changes)).toEqual(
      listing({ created: ['thing:thing-1'], floorsCreated: ['floor-1'] }),
    )
  })

  it('reports unchanged when there is no step to undo and none to redo', () => {
    const dispatcher = counterDispatcher(0)

    expect(dispatcher.undo()).toEqual({ status: 'unchanged' })
    expect(dispatcher.redo()).toEqual({ status: 'unchanged' })
  })

  it('reports unchanged for a redo after a new command took the redo stack away', () => {
    const dispatcher = counterDispatcher(0)
    dispatcher.dispatch(setCount(5))
    dispatcher.undo()
    dispatcher.dispatch(setCount(6))

    expect(dispatcher.redo()).toEqual({ status: 'unchanged' })
  })

  it('acts on the earlier step after a merged step left the history', () => {
    const dispatcher = counterDispatcher(0, {})
    dispatcher.dispatch(setCount(1))
    dispatcher.dispatch(bump(5))
    dispatcher.dispatch(bump(1))
    const [earlier] = dispatcher.history()

    const outcome = dispatcher.undo()

    expect(dispatcher.history()).toHaveLength(0)
    expect(outcome).toEqual({ status: 'applied', changes: reverseChangeSet(earlier!.changes) })
    expect(dispatcher.undo()).toEqual({ status: 'unchanged' })
  })

  it('finds nothing to undo when the only step merged into one that ends where it began', () => {
    const dispatcher = counterDispatcher(0, {})
    dispatcher.dispatch(bump(5))
    dispatcher.dispatch(bump(0))

    expect(dispatcher.undo()).toEqual({ status: 'unchanged' })
  })
})

describe('the outcome of undo and redo on a project', () => {
  it('reports an added floor as removed by the undo and as created again by the redo', () => {
    const dispatcher = projectDispatcher(schemaFixture())
    const command = addFloor('Attic')
    dispatcher.dispatch(command)
    const floorId = command.params.floor.id

    const undone = dispatcher.undo()
    const redone = dispatcher.redo()

    expect(undone.status === 'applied' && listed(undone.changes)).toEqual(
      listing({ floorsRemoved: [floorId] }),
    )
    expect(redone.status === 'applied' && listed(redone.changes)).toEqual(
      listing({ floorsCreated: [floorId] }),
    )
  })
})

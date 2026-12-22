import { describe, expect, it, vi } from 'vitest'
import { BUILTIN_ELEMENT_KINDS } from '../elements/builtin-kinds'
import { NO_CHANGES, type ChangeSet } from './change-set'
import { projectChangeReader } from './changes-between'
import type { CommandHandler, CommandOf, LegacyCoalescing } from './command'
import { CommandRegistry } from './command-registry'
import { Dispatcher } from './dispatcher'
import type { DocumentPatch } from './document-patch'
import { renameFloor } from './handlers/project-commands'
import { partChanges } from './part-changes'
import { FIXTURE_IDS } from './testing/extensions-fixture'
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

function counterRegistry(): CommandRegistry<Counter, CounterCommands> {
  return new CommandRegistry<Counter, CounterCommands>()
    .register('set', assign)
    .register('bump', assign)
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

function countChanged(): ChangeSet {
  return { ...NO_CHANGES, parts: ['count'] }
}

/** Reads a patch as text that holds the value before and after, so a test can tell patches apart. */
function readValues(patch: DocumentPatch): ChangeSet {
  const show = (side: DocumentPatch[number]['before']): string =>
    side.present ? String(side.value) : 'absent'
  return { ...NO_CHANGES, parts: patch.map((c) => `${c.key}:${show(c.before)}>${show(c.after)}`) }
}

describe('the outcome of a dispatch on a small state', () => {
  it('reports the part that a handler changed, and keeps the same change set in the history', () => {
    const dispatcher = new Dispatcher<Counter, CounterCommands>({ count: 0 }, counterRegistry())

    const outcome = dispatcher.dispatch(setCount(5))

    expect(outcome).toEqual({ status: 'applied', changes: countChanged() })
    expect(dispatcher.history().at(-1)?.changes).toEqual(countChanged())
  })

  it('asks the reader it is given for the change set of the patch of the command', () => {
    const custom: ChangeSet = { ...NO_CHANGES, parts: ['custom'] }
    const readChanges = vi.fn<(patch: DocumentPatch) => ChangeSet>(() => custom)
    const dispatcher = new Dispatcher<Counter, CounterCommands>({ count: 0 }, counterRegistry(), {
      readChanges,
    })

    const outcome = dispatcher.dispatch(setCount(5))

    expect(readChanges).toHaveBeenCalledTimes(1)
    expect(readChanges).toHaveBeenCalledWith([
      { key: 'count', before: { present: true, value: 0 }, after: { present: true, value: 5 } },
    ])
    expect(outcome).toEqual({ status: 'applied', changes: custom })
    expect(dispatcher.history().at(-1)?.changes).toEqual(custom)
  })
})

describe('the readers of a change set', () => {
  it('find no change in a patch with no slices', () => {
    expect(projectChangeReader(BUILTIN_ELEMENT_KINDS)([])).toEqual(NO_CHANGES)
    expect(partChanges([])).toEqual(NO_CHANGES)
  })
})

describe('a command that merges into the previous step', () => {
  it('is reported as applied with its own change set, and the step holds the merged one', () => {
    const dispatcher = new Dispatcher<Counter, CounterCommands>({ count: 0 }, counterRegistry(), {
      readChanges: readValues,
    })

    dispatcher.dispatch(bump(1))
    const outcome = dispatcher.dispatch(bump(2))

    expect(outcome).toEqual({ status: 'applied', changes: { ...NO_CHANGES, parts: ['count:1>2'] } })
    expect(dispatcher.history().map((entry) => entry.changes.parts)).toEqual([['count:0>2']])
  })

  it.each([
    ['with nothing before it', 0],
    ['after an earlier step', 1],
  ])('that ends where it began leaves no step behind, %s', (_when, earlierSteps) => {
    const state: Counter = { count: 7 }
    const dispatcher = new Dispatcher<Counter, CounterCommands>(state, counterRegistry())
    for (let step = 0; step < earlierSteps; step += 1) dispatcher.dispatch(setCount(7 + step + 1))
    const first = state.count
    const stepsBefore = dispatcher.history().length

    const out = dispatcher.dispatch(bump(5))
    const back = dispatcher.dispatch(bump(first))

    expect(out.status).toBe('applied')
    expect(back).toEqual({ status: 'applied', changes: countChanged() })
    expect(dispatcher.history()).toHaveLength(stepsBefore)
    expect(dispatcher.canRedo()).toBe(false)
    expect(state.count).toBe(first)
  })
})

describe('a floor renamed and renamed back on a project', () => {
  const FLOOR = FIXTURE_IDS.groundFloor

  it('is applied twice, each time with the floor as changed, and leaves two steps behind', () => {
    const project = schemaFixture()
    const firstName = project.floors[0]!.name
    const dispatcher = projectDispatcher(project)
    const stepsBefore = dispatcher.history().length

    const renamed = dispatcher.dispatch(renameFloor(FLOOR, 'Back parlor'))
    const restored = dispatcher.dispatch(renameFloor(FLOOR, firstName))

    for (const outcome of [renamed, restored]) {
      expect(outcome.status).toBe('applied')
      expect(outcome.status === 'applied' && listed(outcome.changes)).toEqual(
        listing({ floorsChanged: [FLOOR] }),
      )
    }
    expect(dispatcher.history()).toHaveLength(stepsBefore + 2)
    expect(dispatcher.canRedo()).toBe(false)
    expect(project.floors[0]!.name).toBe(firstName)

    dispatcher.undo()
    expect(project.floors[0]!.name).toBe('Back parlor')
    dispatcher.undo()
    expect(project.floors[0]!.name).toBe(firstName)
  })
})

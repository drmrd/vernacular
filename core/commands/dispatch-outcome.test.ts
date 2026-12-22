import { describe, expect, it, vi } from 'vitest'
import { BUILTIN_ELEMENT_KINDS } from '../elements/builtin-kinds'
import { NO_CHANGES, type ChangeSet } from './change-set'
import { projectChangeReader } from './changes-between'
import type { CommandHandler, CommandOf } from './command'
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
}

const assign: CommandHandler<Counter, { value: number }> = {
  apply(state, params) {
    state.count = params.value
  },
}

function counterRegistry(): CommandRegistry<Counter, CounterCommands> {
  return new CommandRegistry<Counter, CounterCommands>().register('set', assign)
}

function setCount(value: number): CommandOf<CounterCommands, 'set'> {
  return { type: 'set', params: { value }, description: `set ${value}` }
}

function countChanged(): ChangeSet {
  return { ...NO_CHANGES, parts: ['count'] }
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

import { describe, expect, it } from 'vitest'
import { BUILTIN_ELEMENT_KINDS } from '../elements/builtin-kinds'
import type { Floor, Project } from '../model/types'
import type { CommandHandler, CommandOf } from './command'
import { CommandRegistry } from './command-registry'
import { projectChangeReader } from './changes-between'
import { Dispatcher } from './dispatcher'
import { FIXTURE_IDS } from './testing/extensions-fixture'
import { listed, listing, type ListedChanges } from './testing/listed-changes'
import { schemaFixture } from './testing/schema-fixture'

interface ReplaceParams {
  readonly slices: (project: Project) => Partial<Project>
}

interface ReplaceCommands {
  replace: ReplaceParams
}

const replaceHandler: CommandHandler<Project, ReplaceParams> = {
  apply(state, params) {
    Object.assign(state, params.slices(state))
  },
}

function replace(slices: ReplaceParams['slices']): CommandOf<ReplaceCommands> {
  return { type: 'replace', params: { slices }, description: 'replace slices' }
}

function withGround(project: Project, change: (floor: Floor) => object): Partial<Project> {
  const floors = project.floors.map((floor) =>
    floor.id === FIXTURE_IDS.groundFloor ? ({ ...floor, ...change(floor) } as Floor) : floor,
  )
  return { floors }
}

interface Row {
  readonly edit: string
  readonly slices: ReplaceParams['slices']
  readonly expected: Partial<ListedChanges>
}

const ROWS: readonly Row[] = [
  {
    edit: 'the floors in another order',
    slices: (project) => ({ floors: [...project.floors].reverse() }),
    expected: { floorsChanged: [FIXTURE_IDS.groundFloor, FIXTURE_IDS.upperFloor] },
  },
  {
    edit: 'two walls that swap places in the list',
    slices: (project) => withGround(project, (floor) => ({ walls: [...floor.walls].reverse() })),
    expected: { changed: [`wall:${FIXTURE_IDS.mainWall}`, `wall:${FIXTURE_IDS.sideWall}`] },
  },
  {
    edit: 'the extensions of a floor',
    slices: (project) => withGround(project, () => ({ extensions: { probe: { n: 2 } } })),
    expected: { floorsChanged: [FIXTURE_IDS.groundFloor] },
  },
  {
    edit: 'a field that a later version adds to a floor',
    slices: (project) => withGround(project, () => ({ laterField: 'added' })),
    expected: { floorsChanged: [FIXTURE_IDS.groundFloor] },
  },
  {
    edit: 'a list on a floor that no element kind names',
    slices: (project) => withGround(project, () => ({ galleries: [{ id: 'gallery-1' }] })),
    expected: { floorsChanged: [FIXTURE_IDS.groundFloor] },
  },
  {
    edit: 'a key of the project that is neither the floors, a list of elements, nor a known part',
    slices: () => ({ bays: [{ id: 'bay-1' }] }) as unknown as Partial<Project>,
    expected: { parts: ['bays'] },
  },
]

describe('a dispatch that replaces a slice of the project', () => {
  it.each(ROWS)('reports $edit as applied, keeps it, and can undo it', (row) => {
    const project = schemaFixture()
    const original = structuredClone(project)
    const registry = new CommandRegistry<Project, ReplaceCommands>().register(
      'replace',
      replaceHandler,
    )
    const dispatcher = new Dispatcher(project, registry, {
      readChanges: projectChangeReader(BUILTIN_ELEMENT_KINDS),
    })

    const outcome = dispatcher.dispatch(replace(row.slices))

    expect(outcome.status).toBe('applied')
    expect(outcome.status === 'applied' && listed(outcome.changes)).toEqual(listing(row.expected))
    expect(project).not.toEqual(original)
    expect(dispatcher.history()).toHaveLength(1)
    expect(dispatcher.canUndo()).toBe(true)
    dispatcher.undo()
    expect(project).toEqual(original)
  })
})

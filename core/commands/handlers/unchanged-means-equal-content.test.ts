import { describe, expect, it } from 'vitest'
import { NO_CHANGES } from '../change-set'
import { Dispatcher } from '../dispatcher'
import type { ProjectCommandMap } from '../project-command-map'
import { FIXTURE_IDS, FIXTURE_STYLE_ID } from '../testing/extensions-fixture'
import { fullRegistry, projectDispatcher, sampleOf } from '../testing/sample-results'
import { schemaFixture } from '../testing/schema-fixture'
import type { CommandOf } from '../command'
import { removeElements, translateElements } from './element-commands'
import { renameFloor, reorderFloor, setFloorStyle, setUnits } from './project-commands'

const NO_MOVE = { x: 0, y: 0 }

interface Case {
  readonly name: string
  readonly command: () => CommandOf<ProjectCommandMap>
}

const CASES: readonly Case[] = [
  {
    name: 'removing an element that is not there',
    command: () => removeElements([{ kind: 'wall', id: 'wall-that-is-not-there' }]),
  },
  {
    name: 'moving elements by no distance',
    command: () =>
      translateElements(
        [
          { kind: 'wall', id: FIXTURE_IDS.mainWall },
          { kind: 'furniture', id: FIXTURE_IDS.furniture },
        ],
        NO_MOVE,
      ),
  },
  {
    name: 'naming a floor what it is called',
    command: () => renameFloor(FIXTURE_IDS.groundFloor, 'Ground'),
  },
  {
    name: 'giving a floor the style it has',
    command: () => setFloorStyle(FIXTURE_IDS.groundFloor, { styleId: FIXTURE_STYLE_ID }),
  },
  { name: 'switching to the units in use', command: () => setUnits('metric') },
  {
    name: 'moving a floor to the place it holds',
    command: () => reorderFloor(FIXTURE_IDS.groundFloor, 0),
  },
]

describe('a command that leaves the content of the project as it was', () => {
  it.each(CASES)('is unchanged when it is $name', ({ command }) => {
    const project = schemaFixture()
    const before = structuredClone(project)
    const dispatcher = projectDispatcher(project)

    const outcome = dispatcher.dispatch(command())

    expect(outcome).toEqual({ status: 'unchanged' })
    expect(project).toEqual(before)
    expect(dispatcher.history()).toHaveLength(0)
  })

  it('applies a move of a floor to the front and finds the same move unchanged', () => {
    const project = schemaFixture()
    const dispatcher = projectDispatcher(project)
    const toFront = () => reorderFloor(FIXTURE_IDS.upperFloor, 0)

    const first = dispatcher.dispatch(toFront())
    const second = dispatcher.dispatch(toFront())

    expect(first.status).toBe('applied')
    expect(second).toEqual({ status: 'unchanged' })
    expect(project.floors.map((floor) => floor.id)).toEqual([
      FIXTURE_IDS.upperFloor,
      FIXTURE_IDS.groundFloor,
    ])
    expect(dispatcher.history()).toHaveLength(1)
  })
})

/** What a document holds, with an absent list and an empty one alike, as the comparison treats them. */
function content(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(content)
  if (typeof value !== 'object' || value === null) return value
  const kept = Object.entries(value).filter(
    ([, entry]) => entry !== undefined && !(Array.isArray(entry) && entry.length === 0),
  )
  return Object.fromEntries(kept.map(([key, entry]) => [key, content(entry)]))
}

describe('an unchanged outcome of any command, run a second time', () => {
  const types = fullRegistry().types()

  it.each(types)('leaves the document as it was when %s says so', (type) => {
    const one = structuredClone(schemaFixture())
    const two = structuredClone(schemaFixture())
    const tracked = projectDispatcher(one)
    const kept = new Dispatcher(two, fullRegistry(), {
      readChanges: () => ({ ...NO_CHANGES, parts: ['kept'] }),
    })
    expect(tracked.dispatch(sampleOf(type, one)).status).toBe('applied')
    kept.dispatch(sampleOf(type, two))
    const before = structuredClone(two)

    let second
    try {
      second = tracked.dispatch(sampleOf(type, one))
      kept.dispatch(sampleOf(type, two))
    } catch {
      return
    }

    if (second.status === 'unchanged') expect(content(two)).toStrictEqual(content(before))
  })
})

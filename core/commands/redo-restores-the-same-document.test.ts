import { describe, expect, it } from 'vitest'
import { createStair } from '../model/factories'
import type { Project } from '../model/types'
import type { CommandRegistry } from './command-registry'
import { Dispatcher } from './dispatcher'
import { moveStair } from './handlers/stair-commands'
import type { ProjectCommandMap, ProjectCommandType } from './project-command-map'
import { createExtensionsFixture } from './testing/extensions-fixture'
import {
  dispatcherFor,
  drawPartition,
  GROUND_FLOOR_ID,
  twoLoopsWithOneRecord,
  UPPER_FLOOR_ID,
} from './testing/room-record-fixtures'
import { fullRegistry, sampleOf } from './testing/sample-results'

const STAIR_ID = 'stair'

/** Counts how often the handler of `type` runs. */
function countRuns<Type extends ProjectCommandType>(
  registry: CommandRegistry<Project, ProjectCommandMap>,
  type: Type,
): () => number {
  const handler = registry.handlerFor(type)
  if (handler === undefined) throw new Error(`expected a handler for ${type}`)
  let runs = 0
  registry.register(type, {
    apply(project, params) {
      runs += 1
      handler.apply(project, params)
    },
  })
  return () => runs
}

/** The document holds the same keys, and each value is the same object. */
function expectSameSlices(project: Project, slices: Project): void {
  const actual = new Map(Object.entries(project))
  const expected = Object.entries(slices)
  expect([...actual.keys()].sort()).toEqual(expected.map(([key]) => key).sort())
  expect(expected.filter(([key, value]) => actual.get(key) !== value).map(([key]) => key)).toEqual(
    [],
  )
}

describe('undo and redo of every registered command', () => {
  it.each(fullRegistry().types())('%s give back the same slices and run no handler', (type) => {
    const project = createExtensionsFixture()
    const before = { ...project }
    const registry = fullRegistry()
    const runs = countRuns(registry, type)
    const dispatcher = new Dispatcher(project, registry)
    dispatcher.dispatch(sampleOf(type, project))
    const after = { ...project }

    dispatcher.undo()
    expectSameSlices(project, before)
    dispatcher.redo()
    expectSameSlices(project, after)
    dispatcher.undo()
    dispatcher.redo()

    expectSameSlices(project, after)
    expect(runs()).toBe(1)
  })
})

describe('redo', () => {
  it('gives back the document at the end of a drag', () => {
    const connection = { fromFloorId: GROUND_FLOOR_ID, toFloorId: UPPER_FLOOR_ID }
    const project = {
      ...twoLoopsWithOneRecord(),
      stairs: [createStair({ connection, id: STAIR_ID })],
    }
    const before = { ...project }
    const dispatcher = dispatcherFor(project)
    const drag = dispatcher.begin('Move stair')
    for (const x of [100, 200, 300]) drag.replace([moveStair(STAIR_ID, { x, y: 0 })])
    drag.commit()
    const after = { ...project }

    dispatcher.undo()
    expectSameSlices(project, before)
    dispatcher.redo()

    expectSameSlices(project, after)
  })

  it('gives back the walls and the room records of a wall command together', () => {
    const project = twoLoopsWithOneRecord()
    const dispatcher = dispatcherFor(project)
    dispatcher.dispatch(drawPartition())
    const after = { ...project }

    dispatcher.undo()
    dispatcher.redo()

    expectSameSlices(project, after)
  })
})

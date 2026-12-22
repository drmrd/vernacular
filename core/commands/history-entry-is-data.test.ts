import { describe, expect, it } from 'vitest'
import type { Project } from '../model/types'
import type { LegacyCoalescing } from './command'
import { Dispatcher } from './dispatcher'
import { SET_CHIMNEY, setChimney } from './handlers/chimney-commands'
import * as porches from './handlers/porch-commands'
import * as projects from './handlers/project-commands'
import * as roofs from './handlers/roof-commands'
import { MOVE_STAIR, moveStair } from './handlers/stair-commands'
import type { HistoryEntry } from './history-entry'
import type { OpenTransaction } from './open-transaction'
import type { ProjectCommand, ProjectCommandMap } from './project-command-map'
import { createExtensionsFixture } from './testing/extensions-fixture'
import { fullRegistry, sampleOf } from './testing/sample-results'

type MergingCommand = ProjectCommand & LegacyCoalescing

/** The history after the commands are dispatched to one document, in order. */
function historyOf(commands: (project: Project) => readonly ProjectCommand[]) {
  const project = createExtensionsFixture()
  const dispatcher = new Dispatcher(project, fullRegistry())
  for (const command of commands(project)) dispatcher.dispatch(command)
  return dispatcher.history()
}

/** A structured clone refuses a function and a proxy, and drops the prototype of a class. */
function expectOnlyData(entry: HistoryEntry | undefined): void {
  expect(entry).toBeDefined()
  expect(structuredClone(entry)).toStrictEqual(entry)
}

/** One command of each creator whose commands merge with the one before them. */
const MERGING_COMMANDS: Readonly<Record<string, (project: Project) => MergingCommand>> = {
  renameFloor(project) {
    const { floorId, name } = sampleOf(projects.RENAME_FLOOR, project).params
    return projects.renameFloor(floorId, name)
  },
  setFloorCeilingHeight(project) {
    const { floorId, height } = sampleOf(projects.SET_FLOOR_CEILING_HEIGHT, project).params
    return projects.setFloorCeilingHeight(floorId, height)
  },
  setFloorElevation(project) {
    const { floorId, elevation } = sampleOf(projects.SET_FLOOR_ELEVATION, project).params
    return projects.setFloorElevation(floorId, elevation)
  },
  moveStair(project) {
    const { stairId, position } = sampleOf(MOVE_STAIR, project).params
    return moveStair(stairId, position)
  },
  setChimney(project) {
    const { chimneyId, changes } = sampleOf(SET_CHIMNEY, project).params
    return setChimney(chimneyId, changes, 'turn')
  },
  setRoofOutline(project) {
    const { floorId, roofId, outline } = sampleOf(roofs.SET_ROOF_OUTLINE, project).params
    return roofs.setRoofOutline(floorId, roofId, outline)
  },
  setRoofParameters(project) {
    const { floorId, roofId, parameters } = sampleOf(roofs.SET_ROOF_PARAMETERS, project).params
    return roofs.setRoofParameters(floorId, roofId, parameters)
  },
  setPorchOutline(project) {
    const { floorId, porchId, outline } = sampleOf(porches.SET_PORCH_OUTLINE, project).params
    return porches.setPorchOutline(floorId, porchId, outline)
  },
  setPorchOutlineAndSteps(project) {
    const { floorId, porchId, outline } = sampleOf(porches.SET_PORCH_OUTLINE, project).params
    return porches.setPorchOutlineAndSteps(floorId, porchId, { outline, steps: [] })
  },
  setPorchParameters(project) {
    const { floorId, porchId, parameters } = sampleOf(porches.SET_PORCH_PARAMETERS, project).params
    return porches.setPorchParameters(floorId, porchId, parameters)
  },
  setPorchSteps(project) {
    const { floorId, porchId, steps } = sampleOf(porches.SET_PORCH_STEPS, project).params
    return porches.setPorchSteps(floorId, porchId, steps)
  },
}

describe('the history entry of every registered command', () => {
  it.each(fullRegistry().types())('%s holds the command and its slices as data', (type) => {
    const entries = historyOf((project) => [sampleOf(type, project)])

    expect(entries).toHaveLength(1)
    expectOnlyData(entries[0])
    expect(entries[0]?.description).toBe(type)
    expect(entries[0]?.commands.map((command) => command.type)).toEqual([type])
    expect(entries[0]?.patch.length).toBeGreaterThan(0)
  })
})

describe('the history entry of a command that can merge', () => {
  it.each(Object.entries(MERGING_COMMANDS))(
    'of %s holds only data, after one command and after two',
    (_creator, build) => {
      const [afterOne] = historyOf((project) => [build(project)])
      const afterTwo = historyOf((project) => [build(project), build(project)])

      expect(afterTwo).toHaveLength(1)
      for (const entry of [afterOne, afterTwo[0]]) {
        expectOnlyData(entry)
        expect(Object.keys(entry?.commands[0] ?? {}).sort()).toEqual([
          'description',
          'params',
          'type',
        ])
      }
    },
  )
})

describe('the history entry of a transaction that holds a command that can merge', () => {
  const COMMAND_KEYS = ['description', 'params', 'type']

  function committedEntry(
    build: (project: Project) => MergingCommand,
    fill: (transaction: OpenTransaction<ProjectCommandMap>, command: MergingCommand) => void,
  ) {
    const project = createExtensionsFixture()
    const dispatcher = new Dispatcher(project, fullRegistry())
    const transaction = dispatcher.begin('Drag')
    fill(transaction, build(project))
    transaction.commit()
    return dispatcher.history()[0]
  }

  it.each(Object.entries(MERGING_COMMANDS))(
    'of %s holds only data, whether it was stepped or replaced in',
    (_creator, build) => {
      const stepped = committedEntry(build, (transaction, command) => transaction.dispatch(command))
      const replaced = committedEntry(build, (transaction, command) =>
        transaction.replace([command]),
      )

      for (const entry of [stepped, replaced]) {
        expectOnlyData(entry)
        expect(Object.keys(entry?.commands[0] ?? {}).sort()).toEqual(COMMAND_KEYS)
      }
    },
  )
})

import { describe, expect, it } from 'vitest'
import type { PorchEdge } from '../model/porch'
import type { Project } from '../model/types'
import { Dispatcher } from './dispatcher'
import { MOVE_BAY, moveBay } from './handlers/bay-commands'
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

/** How far the second command of a pair moves its value from the first one's. */
const SECOND_VALUE_OFFSET_MM = 100

/**
 * One command of each creator that a field or a drag sends again and again as it changes. An
 * offset gives a command on the same target with another value.
 */
const REPEATED_COMMANDS: Readonly<
  Record<string, (project: Project, offset?: number) => ProjectCommand>
> = {
  renameFloor(project, offset = 0) {
    const { floorId, name } = sampleOf(projects.RENAME_FLOOR, project).params
    return projects.renameFloor(floorId, `${name} ${offset}`)
  },
  setFloorCeilingHeight(project, offset = 0) {
    const { floorId, height } = sampleOf(projects.SET_FLOOR_CEILING_HEIGHT, project).params
    return projects.setFloorCeilingHeight(floorId, height + offset)
  },
  setFloorElevation(project, offset = 0) {
    const { floorId, elevation } = sampleOf(projects.SET_FLOOR_ELEVATION, project).params
    return projects.setFloorElevation(floorId, elevation + offset)
  },
  setStoryHeight(project, offset = 0) {
    const { floorId, height } = sampleOf(projects.SET_STORY_HEIGHT, project).params
    return projects.setStoryHeight(floorId, height + offset)
  },
  moveStair(project, offset = 0) {
    const { stairId, position } = sampleOf(MOVE_STAIR, project).params
    return moveStair(stairId, { x: position.x + offset, y: position.y })
  },
  moveBay(project, offset = 0) {
    const { floorId, bayId, position } = sampleOf(MOVE_BAY, project).params
    // Back toward the opening of the wall: past the bay the wall has no room for the offset.
    return moveBay(floorId, bayId, position - offset)
  },
  setChimney(project, offset = 0) {
    const { chimneyId, changes } = sampleOf(SET_CHIMNEY, project).params
    const heightAboveRoof = (changes.heightAboveRoof ?? 0) + offset
    return setChimney(chimneyId, { ...changes, heightAboveRoof })
  },
  setRoofOutline(project, offset = 0) {
    const { floorId, roofId, outline } = sampleOf(roofs.SET_ROOF_OUTLINE, project).params
    const moved = outline.map((edge) => ({
      ...edge,
      start: { x: edge.start.x, y: edge.start.y + offset },
    }))
    return roofs.setRoofOutline(floorId, roofId, moved)
  },
  setRoofParameters(project, offset = 0) {
    const { floorId, roofId, parameters } = sampleOf(roofs.SET_ROOF_PARAMETERS, project).params
    const overhang = parameters.overhang + offset
    return roofs.setRoofParameters(floorId, roofId, { ...parameters, overhang })
  },
  setPorchOutline(project, offset = 0) {
    const { floorId, porchId, outline } = sampleOf(porches.SET_PORCH_OUTLINE, project).params
    return porches.setPorchOutline(floorId, porchId, widened(outline, offset))
  },
  setPorchOutlineAndSteps(project, offset = 0) {
    const { floorId, porchId, outline } = sampleOf(porches.SET_PORCH_OUTLINE, project).params
    const payload = { outline: widened(outline, offset), steps: [] }
    return porches.setPorchOutlineAndSteps(floorId, porchId, payload)
  },
  setPorchParameters(project, offset = 0) {
    const { floorId, porchId, parameters } = sampleOf(porches.SET_PORCH_PARAMETERS, project).params
    const deckDrop = parameters.deckDrop + offset
    return porches.setPorchParameters(floorId, porchId, { ...parameters, deckDrop })
  },
  setPorchSteps(project, offset = 0) {
    const { floorId, porchId, steps } = sampleOf(porches.SET_PORCH_STEPS, project).params
    const moved = steps.map((flight) => ({ ...flight, position: flight.position + offset }))
    return porches.setPorchSteps(floorId, porchId, moved)
  },
}

/** The outline with its far side moved out, so the porch is wider and stays a rectangle. */
function widened(outline: readonly PorchEdge[], offset: number): PorchEdge[] {
  return outline.map((edge) =>
    edge.start.x > 0 ? { ...edge, start: { x: edge.start.x + offset, y: edge.start.y } } : edge,
  )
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

describe('the history entries of a command sent twice with two values', () => {
  it.each(Object.entries(REPEATED_COMMANDS))(
    'of %s are one step each, and hold only data',
    (_creator, build) => {
      const [afterOne] = historyOf((project) => [build(project)])
      const afterTwo = historyOf((project) => [
        build(project),
        build(project, SECOND_VALUE_OFFSET_MM),
      ])

      expect(afterTwo).toHaveLength(2)
      for (const entry of [afterOne, ...afterTwo]) {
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

describe('the history entry of a transaction that holds one of those commands', () => {
  const COMMAND_KEYS = ['description', 'params', 'type']

  function committedEntry(
    build: (project: Project) => ProjectCommand,
    fill: (transaction: OpenTransaction<ProjectCommandMap>, command: ProjectCommand) => void,
  ) {
    const project = createExtensionsFixture()
    const dispatcher = new Dispatcher(project, fullRegistry())
    const transaction = dispatcher.begin('Drag')
    fill(transaction, build(project))
    transaction.commit()
    return dispatcher.history()[0]
  }

  it.each(Object.entries(REPEATED_COMMANDS))(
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

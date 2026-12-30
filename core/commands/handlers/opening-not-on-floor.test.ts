import { describe, expect, it } from 'vitest'
import { createEmptyProject, createFloor, createOpening, createWall } from '../../model/factories'
import type { Opening, Project } from '../../model/types'
import type { ProjectCommand } from '../project-command-map'
import { rejectionOfOutcome } from '../testing/outcome-of'
import { projectDispatcher } from '../testing/sample-results'
import {
  flipOpening,
  moveOpening,
  removeOpening,
  resizeOpening,
  resizeOpeningEdge,
  setOpeningProjection,
  setOpeningSillOrLintel,
  setOpeningType,
} from './opening-commands'

const GROUND = 'ground'
const UPPER = 'upper'
const MISSING = 'opening-missing'
const UPSTAIRS_DOOR = 'door-upstairs'
const WALL_LENGTH_MM = 6000
const DOOR_POSITION_MM = 1500
const POSITION_MM = 3000
const SIZE = { width: 900, height: 2000, sillHeight: 0 }

function door(id: string, hostWallId: string): Opening {
  return createOpening({
    id,
    type: 'single-swing-door',
    hostWallId,
    position: DOOR_POSITION_MM,
  })
}

function floorWithADoor(floorId: string, doorId: string) {
  const wallId = `wall-${floorId}`
  const wall = createWall({ x: 0, y: 0 }, { x: WALL_LENGTH_MM, y: 0 }, { id: wallId })
  return {
    ...createFloor(floorId, { id: floorId, walls: [wall] }),
    openings: [door(doorId, wallId)],
  }
}

function house(): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  project.floors = [floorWithADoor(GROUND, 'door-ground'), floorWithADoor(UPPER, UPSTAIRS_DOOR)]
  return project
}

function refusalOfProjection(openingId: string) {
  return rejectionOfOutcome(
    projectDispatcher(house()).dispatch(setOpeningProjection(GROUND, openingId, POSITION_MM)),
  )
}

const COMMANDS: [string, (openingId: string) => ProjectCommand][] = [
  ['a move', (id) => moveOpening(GROUND, id, POSITION_MM)],
  ['a resize', (id) => resizeOpening(GROUND, id, SIZE)],
  ['a resize by one edge', (id) => resizeOpeningEdge(GROUND, id, SIZE.width, POSITION_MM)],
  ['a flip', (id) => flipOpening(GROUND, id, 'hinge')],
  ['a change of type', (id) => setOpeningType(GROUND, id, 'double-swing-door')],
  ['a removal', (id) => removeOpening(GROUND, id)],
  [
    'a change of the sill',
    (id) => setOpeningSillOrLintel(GROUND, id, { part: 'sill', value: { kind: 'none' } }),
  ],
]

describe.each([
  ['that no floor holds', MISSING],
  ['that stands on another floor', UPSTAIRS_DOOR],
])('a command that names an opening %s', (_which, openingId) => {
  it.each(COMMANDS)(
    'refuses %s the way the projection command does and keeps the project',
    (_name, command) => {
      const project = house()
      const before = structuredClone(project)
      const dispatcher = projectDispatcher(project)

      const rejection = rejectionOfOutcome(dispatcher.dispatch(command(openingId)))

      expect(rejection.rule).toBe('opening/not-on-floor')
      expect(rejection).toEqual(refusalOfProjection(openingId))
      expect(project).toEqual(before)
      expect(dispatcher.history()).toEqual([])
    },
  )
})

describe('a command that names one of two openings on a floor', () => {
  const NAMED = 'door-named'
  const NEIGHBOR = door('door-neighbor', `wall-${GROUND}`)

  function houseWithTwoDoors(): Project {
    const project = house()
    const [ground, upper] = project.floors
    const named = { ...door(NAMED, `wall-${GROUND}`), position: WALL_LENGTH_MM - DOOR_POSITION_MM }
    project.floors = [{ ...ground!, openings: [NEIGHBOR, named] }, upper!]
    return project
  }

  it.each(COMMANDS)('applies %s to that opening alone', (_name, command) => {
    const project = houseWithTwoDoors()
    const before = project.floors[0]!.openings[1]

    const outcome = projectDispatcher(project).dispatch(command(NAMED))

    expect(outcome.status).toBe('applied')
    const [neighbor, named] = project.floors[0]!.openings
    expect(neighbor).toEqual(NEIGHBOR)
    expect(named).not.toEqual(before)
  })
})

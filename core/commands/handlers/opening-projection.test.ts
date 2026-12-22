import { describe, expect, it } from 'vitest'
import { CommandRegistry } from '../command-registry'
import { Dispatcher } from '../dispatcher'
import type { ProjectCommandMap } from '../project-command-map'
import { createEmptyProject, createFloor, createOpening, createWall } from '../../model/factories'
import type { Opening, Project } from '../../model/types'
import { registerOpeningCommands, setOpeningProjection } from './opening-commands'
import { refusalOf } from './roof-commands-test-support'

const FLOOR_ID = 'ground'
const HOST_WALL_ID = 'wall-1'
const GARDEN_WINDOW_ID = 'garden-1'
const DOOR_ID = 'door-1'
const DEFAULT_PROJECTION_MM = 350
const DEEP_PROJECTION_MM = 450

function openingsOf(project: Project): Opening[] {
  return project.floors[0]?.openings ?? []
}

function openingNamed(project: Project, id: string): Opening | undefined {
  return openingsOf(project).find((opening) => opening.id === id)
}

function houseWithAGardenWindow(): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  const wall = createWall({ x: 0, y: 0 }, { x: 6000, y: 0 }, { id: HOST_WALL_ID })
  const garden = createOpening({
    id: GARDEN_WINDOW_ID,
    type: 'garden-window',
    hostWallId: HOST_WALL_ID,
    position: 3000,
  })
  const door = createOpening({
    id: DOOR_ID,
    type: 'single-swing-door',
    hostWallId: HOST_WALL_ID,
    position: 1000,
  })
  project.floors = [createFloor('Ground', { id: FLOOR_ID, walls: [wall] })]
  project.floors[0]!.openings = [garden, door]
  return project
}

function dispatcherFor(project: Project): Dispatcher<Project, ProjectCommandMap> {
  const registry = new CommandRegistry<Project, ProjectCommandMap>()
  registerOpeningCommands(registry)
  return new Dispatcher(project, registry)
}

describe('setOpeningProjection', () => {
  it('stores the projection of a garden window and reads it back the same', () => {
    const project = houseWithAGardenWindow()

    dispatcherFor(project).dispatch(
      setOpeningProjection(FLOOR_ID, GARDEN_WINDOW_ID, DEEP_PROJECTION_MM),
    )

    expect(openingNamed(project, GARDEN_WINDOW_ID)?.projection).toBe(DEEP_PROJECTION_MM)
  })

  it('is one undo step that takes the key away again, and a redo that stores it', () => {
    const project = houseWithAGardenWindow()
    const before = structuredClone(project)
    const dispatcher = dispatcherFor(project)

    dispatcher.dispatch(setOpeningProjection(FLOOR_ID, GARDEN_WINDOW_ID, DEEP_PROJECTION_MM))
    dispatcher.undo()

    expect(project).toEqual(before)
    expect('projection' in openingNamed(project, GARDEN_WINDOW_ID)!).toBe(false)

    dispatcher.redo()

    expect(openingNamed(project, GARDEN_WINDOW_ID)?.projection).toBe(DEEP_PROJECTION_MM)
  })

  it('changes only the opening it names', () => {
    const project = houseWithAGardenWindow()
    const door = structuredClone(openingNamed(project, DOOR_ID))

    dispatcherFor(project).dispatch(
      setOpeningProjection(FLOOR_ID, GARDEN_WINDOW_ID, DEFAULT_PROJECTION_MM),
    )

    expect(openingNamed(project, DOOR_ID)).toEqual(door)
    expect(openingsOf(project).map(({ id }) => id)).toEqual([GARDEN_WINDOW_ID, DOOR_ID])
  })

  it('removes the stored projection when it is cleared, so the window takes the default of its type', () => {
    const project = houseWithAGardenWindow()
    const dispatcher = dispatcherFor(project)
    dispatcher.dispatch(setOpeningProjection(FLOOR_ID, GARDEN_WINDOW_ID, DEEP_PROJECTION_MM))

    dispatcher.dispatch(setOpeningProjection(FLOOR_ID, GARDEN_WINDOW_ID, null))

    expect('projection' in openingNamed(project, GARDEN_WINDOW_ID)!).toBe(false)
  })

  it('stores a projection on an opening of a type that does not project, where it has no effect', () => {
    const project = houseWithAGardenWindow()

    dispatcherFor(project).dispatch(setOpeningProjection(FLOOR_ID, DOOR_ID, DEEP_PROJECTION_MM))

    expect(openingNamed(project, DOOR_ID)?.projection).toBe(DEEP_PROJECTION_MM)
  })

  it.each([-1, Number.NaN, Number.POSITIVE_INFINITY])(
    'refuses a projection of %s and leaves the project as it was',
    (projection) => {
      const project = houseWithAGardenWindow()
      const before = structuredClone(project)

      const rejection = refusalOf(
        dispatcherFor(project),
        setOpeningProjection(FLOOR_ID, GARDEN_WINDOW_ID, projection),
      )

      expect(rejection.rule).toBe('length/non-negative')
      expect(rejection.message).toMatch(/projection/i)
      expect(project).toEqual(before)
    },
  )

  it('refuses an opening that the floor does not hold', () => {
    const project = houseWithAGardenWindow()

    const rejection = refusalOf(
      dispatcherFor(project),
      setOpeningProjection(FLOOR_ID, 'missing', 300),
    )

    expect(rejection.rule).toBe('opening/not-on-floor')
    expect(openingNamed(project, GARDEN_WINDOW_ID)?.projection).toBeUndefined()
  })
})

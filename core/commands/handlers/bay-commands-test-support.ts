import { expect } from 'vitest'
import type { Bay } from '../../model/bay'
import { createEmptyProject, createFloor, createOpening, createWall } from '../../model/factories'
import type { Opening, Project } from '../../model/types'
import { CommandRegistry } from '../command-registry'
import { Dispatcher } from '../dispatcher'
import type { ProjectCommandMap } from '../project-command-map'
import { registerBayCommands } from './bay-command-handlers'
import { setBayType } from './bay-commands'

export { refusalOf } from './roof-commands-test-support'

export const GROUND_FLOOR_ID = 'floor-ground'
export const UPPER_FLOOR_ID = 'floor-upper'

/** The wall of the sample bay: 8000 long on the ground floor, positive side toward +y. */
export const HOST_WALL_ID = 'south'
const HOST_WALL_LENGTH_MM = 8000

export interface BaysOnFloors {
  ground?: Bay[]
  upper?: Bay[]
  openings?: Opening[]
}

/**
 * A project with a ground floor that holds the host wall of the sample bay, and an empty upper
 * floor. The given bays and openings stand on the ground floor; a floor with none has no key.
 */
export function projectWithBays({
  ground = [],
  upper = [],
  openings = [],
}: BaysOnFloors = {}): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  const wall = createWall({ x: 0, y: 0 }, { x: HOST_WALL_LENGTH_MM, y: 0 }, { id: HOST_WALL_ID })
  const groundFloor = { ...createFloor('Ground', { id: GROUND_FLOOR_ID }), walls: [wall], openings }
  const upperFloor = createFloor('Upper', { id: UPPER_FLOOR_ID })
  project.floors = [
    ground.length > 0 ? { ...groundFloor, bays: ground } : groundFloor,
    upper.length > 0 ? { ...upperFloor, bays: upper } : upperFloor,
  ]
  return project
}

export function bayDispatcher(project: Project): Dispatcher<Project, ProjectCommandMap> {
  const registry = new CommandRegistry<Project, ProjectCommandMap>()
  registerBayCommands(registry)
  return new Dispatcher(project, registry)
}

export function groundBays(project: Project): Bay[] | undefined {
  return project.floors[0]?.bays
}

export function storedBay(project: Project, id = 'bay-1'): Bay {
  const bay = groundBays(project)?.find((candidate) => candidate.id === id)
  if (!bay) throw new Error(`The project has no bay ${id}`)
  return bay
}

/** The sample bay `bay-1` as stored after a change to `type`, alone on the ground floor. */
export function convert(bay: Bay, type: string): Bay {
  const project = projectWithBays({ ground: [bay] })
  bayDispatcher(project).dispatch(setBayType(GROUND_FLOOR_ID, 'bay-1', type))
  return storedBay(project)
}

/** A door on the host wall, centered at `position`, as wide as `width`. */
export function doorOnHostWall(position: number, width: number): Opening {
  return createOpening({ id: 'door-1', type: 'door', hostWallId: HOST_WALL_ID, position, width })
}

/**
 * Checks the message of a refusal: a message that a rule gives, or a pattern for one that takes
 * names. The rule of a rejection is checked apart from it.
 */
export function expectMessage(
  refusal: { readonly message: string },
  message: RegExp | string,
): void {
  if (typeof message === 'string') expect(refusal.message).toContain(message)
  else expect(refusal.message).toMatch(message)
}

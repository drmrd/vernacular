// Shared setup for the chimney command tests: a two-floor project, stacks
// built at the origin, and a dispatcher with the chimney commands registered.

import { createChimney, createEmptyProject, createFloor } from '../../model/factories'
import type { Chimney, Project } from '../../model/types'
import { CommandRegistry } from '../command-registry'
import { Dispatcher } from '../dispatcher'
import type { ProjectCommandMap } from '../project-command-map'
import { registerChimneyCommands } from '../handlers/chimney-commands'

export const GROUND_FLOOR_ID = 'floor-ground'
export const UPPER_FLOOR_ID = 'floor-upper'

/** A stack with the given id at the origin on the ground floor. */
export function originChimney(id: string, overrides: Partial<Chimney> = {}): Chimney {
  return {
    ...createChimney({ id, position: { x: 0, y: 0 }, baseFloorId: GROUND_FLOOR_ID }),
    ...overrides,
  }
}

/** A project with a ground and an upper floor; `chimneys` stays unset when omitted. */
export function chimneyProject(chimneys?: Chimney[]): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  project.floors = [
    createFloor('Ground', { id: GROUND_FLOOR_ID }),
    createFloor('Upper', { id: UPPER_FLOOR_ID }),
  ]
  if (chimneys) project.chimneys = chimneys
  return project
}

/** A dispatcher with the chimney commands plus any extra registrations. */
export function chimneyDispatcher(
  project: Project,
  registerMore: (registry: CommandRegistry<Project, ProjectCommandMap>) => void = () => undefined,
): Dispatcher<Project, ProjectCommandMap> {
  const registry = new CommandRegistry<Project, ProjectCommandMap>()
  registerChimneyCommands(registry)
  registerMore(registry)
  return new Dispatcher(project, registry)
}

/** Runs a command that must fail and returns the error it threw. */
export function captureFailure(run: () => void): Error {
  try {
    run()
  } catch (error) {
    return error as Error
  }
  throw new Error('expected the command to fail')
}

import { expect } from 'vitest'
import { createEmptyProject, createFloor } from '../../model/factories'
import type { Project } from '../../model/types'
import type { Roof } from '../../model/roof'
import type { ProjectCommand } from '../project-command-map'
import { CommandRegistry } from '../command-registry'
import { Dispatcher } from '../dispatcher'
import type { ProjectCommandMap } from '../project-command-map'
import { boxRoof } from '../testing/box-roof'
import { registerRoofCommands } from './roof-command-handlers'

export const GROUND_FLOOR_ID = 'floor-ground'
export const UPPER_FLOOR_ID = 'floor-upper'

/** The same roof with its corners listed clockwise, which `checkedRoof` winds back. */
export function clockwiseBoxRoof(id: string): Roof {
  const roof = boxRoof(id)
  const [south, east, north, west] = roof.outline
  if (!south || !east || !north || !west) throw new Error('The box roof has four edges')
  return { ...roof, outline: [south, west, north, east] }
}

/** A project with an empty ground floor and an empty upper floor, and the given roofs on the ground floor. */
export function projectWithRoofs(groundRoofs: Roof[] = []): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  const ground = createFloor('Ground', { id: GROUND_FLOOR_ID })
  project.floors = [
    groundRoofs.length > 0 ? { ...ground, roofs: groundRoofs } : ground,
    createFloor('Upper', { id: UPPER_FLOOR_ID }),
  ]
  return project
}

export function roofDispatcher(project: Project): Dispatcher<Project, ProjectCommandMap> {
  const registry = new CommandRegistry<Project, ProjectCommandMap>()
  registerRoofCommands(registry)
  return new Dispatcher(project, registry)
}

/** Dispatches a command that must be refused, checks that it was rolled back, and returns the rule's Error. */
export function refusalCause(
  dispatcher: Dispatcher<Project, ProjectCommandMap>,
  command: ProjectCommand,
): Error {
  let thrown: unknown
  try {
    dispatcher.dispatch(command)
  } catch (error) {
    thrown = error
  }
  expect(thrown).toBeInstanceOf(Error)
  expect((thrown as Error).message).toMatch(/rolled back/)
  const cause = (thrown as Error).cause
  expect(cause).toBeInstanceOf(Error)
  return cause as Error
}

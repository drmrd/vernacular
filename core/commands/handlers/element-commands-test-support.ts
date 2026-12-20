import { expect } from 'vitest'
import { BUILTIN_ELEMENT_KINDS } from '../../elements/builtin-kinds'
import type { ElementKindRegistry } from '../../elements/element-kind'
import { elementKey } from '../../elements/element-ref'
import type { Project } from '../../model/types'
import { CommandRegistry } from '../command-registry'
import { Dispatcher } from '../dispatcher'
import type { ProjectCommandMap } from '../project-command-map'
import { FIXTURE_IDS } from '../testing/extensions-fixture'
import { schemaFixture } from '../testing/schema-fixture'
import { registerAllProjectCommands } from './register-all-project-commands'

export const ids = FIXTURE_IDS

/** The fixture is built once: its porch outline ids are random, so two builds never deep-equal. */
const BUILT_DOCUMENT: Project = schemaFixture()

/** A document with every kind of element over two floors, a fresh object graph on each call. */
export function elementDocument(): Project {
  return structuredClone(BUILT_DOCUMENT)
}

/** A dispatcher over `project` with every project command, the element commands over `kinds`. */
export function elementDispatcher(
  project: Project,
  kinds: ElementKindRegistry = BUILTIN_ELEMENT_KINDS,
): Dispatcher<Project, ProjectCommandMap> {
  return new Dispatcher(
    project,
    registerAllProjectCommands(new CommandRegistry<Project, ProjectCommandMap>(), kinds),
  )
}

/** The key of every element of the built-in kinds that the project holds, in no set order. */
export function elementKeysOf(project: Project): string[] {
  const perFloor = project.floors.flatMap((floor) => [
    ...floor.walls.map((item) => elementKey({ kind: 'wall', id: item.id })),
    ...floor.openings.map((item) => elementKey({ kind: 'opening', id: item.id })),
    ...floor.dimensions.map((item) => elementKey({ kind: 'dimension', id: item.id })),
    ...floor.furniture.map((item) => elementKey({ kind: 'furniture', id: item.id })),
    ...floor.underlays.map((item) => elementKey({ kind: 'underlay', id: item.id })),
    ...(floor.roofs ?? []).map((item) => elementKey({ kind: 'roof', id: item.id })),
    ...(floor.porches ?? []).map((item) => elementKey({ kind: 'porch', id: item.id })),
    ...(floor.bays ?? []).map((item) => elementKey({ kind: 'bay', id: item.id })),
  ])
  const perProject = [
    ...project.stairs.map((item) => elementKey({ kind: 'stair', id: item.id })),
    ...(project.chimneys ?? []).map((item) => elementKey({ kind: 'chimney', id: item.id })),
  ]
  return [...perFloor, ...perProject]
}

/** Runs `run` and expects it to throw an error whose `cause` message matches `pattern`. */
export function expectCauseToMatch(run: () => unknown, pattern: RegExp): void {
  let thrown: unknown
  try {
    run()
  } catch (error) {
    thrown = error
  }
  expect(thrown).toBeInstanceOf(Error)
  expect((thrown as Error).cause).toBeInstanceOf(Error)
  expect(((thrown as Error).cause as Error).message).toMatch(pattern)
}

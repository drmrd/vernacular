// Helpers for the tests that run the sample parameters of every registered
// command type against a fixture document.

import { BUILTIN_ELEMENT_KINDS } from '../../elements/builtin-kinds'
import type { Project } from '../../model/types'
import { projectChangeReader } from '../changes-between'
import type { CommandOf } from '../command'
import { CommandRegistry } from '../command-registry'
import { Dispatcher } from '../dispatcher'
import type { ProjectCommandMap, ProjectCommandType } from '../project-command-map'
import { registerAllProjectCommands } from '../handlers/register-all-project-commands'
import { COMMAND_SAMPLES } from './command-samples'
import { schemaFixture } from './schema-fixture'

/** A registry holding every project command. */
export function fullRegistry(): CommandRegistry<Project, ProjectCommandMap> {
  return registerAllProjectCommands(
    new CommandRegistry<Project, ProjectCommandMap>(),
    BUILTIN_ELEMENT_KINDS,
  )
}

/** A dispatcher over `project` that reports elements, floors, and parts, as the one of a session does. */
export function projectDispatcher(
  project: Project,
  registry: CommandRegistry<Project, ProjectCommandMap> = fullRegistry(),
): Dispatcher<Project, ProjectCommandMap> {
  return new Dispatcher(project, registry, {
    readChanges: projectChangeReader(BUILTIN_ELEMENT_KINDS),
  })
}

/** The sample command of `type`, built from `project`. */
export function sampleOf<Type extends ProjectCommandType>(
  type: Type,
  project: Project,
): CommandOf<ProjectCommandMap, Type> {
  return { type, params: COMMAND_SAMPLES[type](project), description: type }
}

/** Dispatches the sample command of `type` to `project`, built from `project`, in place. */
export function dispatchSample(
  project: Project,
  type: ProjectCommandType,
  registry: CommandRegistry<Project, ProjectCommandMap> = fullRegistry(),
): void {
  new Dispatcher(project, registry).dispatch(sampleOf(type, project))
}

/** Applies the sample command of `type` to a fresh copy of the schema fixture and returns the result. */
export function resultOfSample(
  registry: CommandRegistry<Project, ProjectCommandMap>,
  type: ProjectCommandType,
): Project {
  const project = structuredClone(schemaFixture())
  dispatchSample(project, type, registry)
  return project
}

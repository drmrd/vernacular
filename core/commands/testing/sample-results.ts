// Helpers for the tests that run the sample parameters of every registered
// command type against a fixture document.

import { BUILTIN_ELEMENT_KINDS } from '../../elements/builtin-kinds'
import type { Project } from '../../model/types'
import { CommandRegistry } from '../command-registry'
import { Dispatcher } from '../dispatcher'
import type { ProjectCommandMap } from '../project-command-map'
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

/** Dispatches the sample command of `type` to `project`, built from `project`, in place. */
export function dispatchSample(
  project: Project,
  type: string,
  registry: CommandRegistry<Project, ProjectCommandMap> = fullRegistry(),
): void {
  const sample = COMMAND_SAMPLES[type]
  if (sample === undefined) {
    throw new Error(`no sample parameters for the registered command ${type}`)
  }
  new Dispatcher(project, registry).dispatch({
    type,
    params: sample(project),
    description: type,
  })
}

/** Applies the sample command of `type` to a fresh copy of the schema fixture and returns the result. */
export function resultOfSample(
  registry: CommandRegistry<Project, ProjectCommandMap>,
  type: string,
): Project {
  const project = structuredClone(schemaFixture())
  dispatchSample(project, type, registry)
  return project
}

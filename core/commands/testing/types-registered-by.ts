// The command types that a handler file registers. The registrar has `register` and nothing else, so
// a file that registers by a plain string, or that needs the whole registry, does not run here.

import type { Project } from '../../model/types'
import type { CommandRegistrar } from '../command-registry'
import type { ProjectCommandMap } from '../project-command-map'

type Registrar = CommandRegistrar<Project, ProjectCommandMap>

/** The types that `registerCommands` gives to a registrar, sorted. */
export function typesRegisteredBy(registerCommands: (registrar: Registrar) => unknown): string[] {
  const types: string[] = []
  registerCommands({
    register(type) {
      types.push(type)
    },
  })
  return types.sort()
}

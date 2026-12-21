// Sample parameters for every registered command type, built against the ids
// of the extensions fixture. A type of the project map that has no entry here
// does not compile, and command-samples.test.ts fails for a type of the map
// that has an entry and no handler.

import type { ProjectCommandMap } from '../project-command-map'
import { FLOOR_COMMAND_SAMPLES } from './floor-command-samples'
import { PROJECT_COMMAND_SAMPLES, type CommandSamples } from './project-command-samples'

/** The parameters of each command type, built from a fixture document and keyed by command type. */
export const COMMAND_SAMPLES: CommandSamples<ProjectCommandMap> = {
  ...PROJECT_COMMAND_SAMPLES,
  ...FLOOR_COMMAND_SAMPLES,
}

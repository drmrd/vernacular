import type { LegacyCoalescing } from './command'
import type { ProjectCommand } from './project-command-map'

/** The command as a new undo step, whatever came before it. */
export function asNewUndoStep(command: ProjectCommand & LegacyCoalescing): ProjectCommand {
  const step = { ...command }
  delete step.coalesceWith
  return step
}

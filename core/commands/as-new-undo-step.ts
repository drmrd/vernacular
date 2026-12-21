import type { Command } from './command'

/** The command as a new undo step, whatever came before it. */
export function asNewUndoStep({ type, params, description }: Command): Command {
  return { type, params, description }
}

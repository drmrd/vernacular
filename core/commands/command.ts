import type { ProjectCommandMap } from './project-command-map'

/**
 * A command describes a single state mutation that is looked up by its `type` and applied by a
 * registered handler. This keeps the mutation boundary data-driven: callers name the change rather
 * than reaching into the model.
 *
 * It is the command of a type in a map from command types to parameters. A union over the map's
 * types when no type is given, so the parameters of each member follow from its `type`.
 */
export type CommandOf<Map, Type extends keyof Map = keyof Map> = {
  [T in Type & string]: {
    readonly type: T
    readonly params: Map[T]
    readonly description: string
  }
}[Type & string]

/** A command that can merge itself with the one before it, until merging moves out of commands. */
export interface LegacyCoalescing<Commands = ProjectCommandMap> {
  /**
   * Merges this command with the immediately preceding one so a continuous gesture (such as a
   * drag) collapses into a single undoable step instead of flooding the history with one entry
   * per frame. Returns the merged command, or `null` to keep the two commands as separate entries.
   */
  coalesceWith?(previous: CommandOf<Commands>): CommandOf<Commands> | null
}

/** The command as a new undo step, whatever came before it: its data, with no way to merge. */
export function asNewStep<Commands>(
  command: CommandOf<Commands> & LegacyCoalescing<Commands>,
): CommandOf<Commands> {
  const step = { ...command }
  delete step.coalesceWith
  return step
}

export interface CommandHandler<S, P> {
  /** Mutates the working `state` according to `params`. */
  apply(state: S, params: P): void
}

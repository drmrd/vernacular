/**
 * A command describes a single state mutation that is looked up by its string
 * `type` and applied by a registered handler. This keeps the mutation boundary
 * data-driven: callers name the change rather than reaching into the model.
 */

export interface Command<P = unknown> {
  type: string
  params: P
  description: string
  /**
   * Merges this command with the immediately preceding one so a continuous
   * gesture (such as a drag) collapses into a single undoable step instead of
   * flooding the history with one entry per frame. Returns the merged command,
   * or `null` to keep the two commands as separate history entries.
   */
  coalesceWith?(previous: Command): Command | null
}

/**
 * The command of a type in a map from command types to parameters. A union over the map's types
 * when no type is given, so the parameters of each member follow from its `type`.
 */
export type CommandOf<Map, Type extends keyof Map = keyof Map> = {
  [T in Type & string]: {
    readonly type: T
    readonly params: Map[T]
    readonly description: string
  }
}[Type & string]

/** A command that can merge itself with the one before it, until merging moves out of commands. */
export interface LegacyCoalescing {
  coalesceWith?(previous: Command): Command | null
}

export interface CommandHandler<S, P> {
  /** Mutates the working `state` according to `params`. */
  apply(state: S, params: P): void
}

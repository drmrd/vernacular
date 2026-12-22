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

export interface CommandHandler<S, P> {
  /** Mutates the working `state` according to `params`. */
  apply(state: S, params: P): void
}

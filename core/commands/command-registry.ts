import type { CommandHandler } from './command'

/** What a handler file needs of a registry: to register a handler under a type of its map. */
export interface CommandRegistrar<S, Commands> {
  register<Type extends keyof Commands & string>(
    type: Type,
    handler: CommandHandler<S, Commands[Type]>,
  ): unknown
}

export class CommandRegistry<S, Commands> implements CommandRegistrar<S, Commands> {
  private readonly handlers = new Map<string, CommandHandler<S, unknown>>()

  register<Type extends keyof Commands & string>(
    type: Type,
    handler: CommandHandler<S, Commands[Type]>,
  ): this {
    return this.registerUntyped(type, handler)
  }

  /** Until the untyped path is removed: registers a handler under any type. */
  registerUntyped<P>(type: string, handler: CommandHandler<S, P>): this {
    // `apply` is a method, so its parameters are checked bivariantly; a
    // CommandHandler<S, P> is therefore assignable to CommandHandler<S, unknown>
    // without a cast.
    this.handlers.set(type, handler)
    return this
  }

  handlerFor<Type extends keyof Commands & string>(
    type: Type,
  ): CommandHandler<S, Commands[Type]> | undefined {
    return this.handlerForUntyped(type)
  }

  /** Until the untyped path is removed: the handler of any type, whose parameters are unknown. */
  handlerForUntyped(type: string): CommandHandler<S, unknown> | undefined {
    return this.handlers.get(type)
  }

  /** Every registered type in registration order, each once. */
  types(): (keyof Commands & string)[] {
    // Until the untyped path is removed, a type registered through `registerUntyped` can lie
    // outside the map, so this list is wider than its type says.
    return [...this.handlers.keys()] as (keyof Commands & string)[]
  }
}

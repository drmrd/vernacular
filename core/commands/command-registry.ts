import type { CommandHandler } from './command'

/** What a handler file needs of a registry: to register a handler under a type of its map. */
export interface CommandRegistrar<S, Commands> {
  register<Type extends keyof Commands & string>(
    type: Type,
    handler: CommandHandler<S, Commands[Type]>,
  ): unknown
}

export class CommandRegistry<S, Commands> implements CommandRegistrar<S, Commands> {
  private readonly handlers = new Map<
    keyof Commands & string,
    CommandHandler<S, Commands[keyof Commands & string]>
  >()

  register<Type extends keyof Commands & string>(
    type: Type,
    handler: CommandHandler<S, Commands[Type]>,
  ): this {
    this.handlers.set(type, handler)
    return this
  }

  handlerFor<Type extends keyof Commands & string>(
    type: Type,
  ): CommandHandler<S, Commands[Type]> | undefined {
    return this.handlers.get(type)
  }

  /** Every registered type in registration order, each once. */
  types(): (keyof Commands & string)[] {
    return [...this.handlers.keys()]
  }
}

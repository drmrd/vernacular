import type { ElementBuilder } from './element-builder'

export interface ElementBuilderRegistry {
  readonly builders: readonly ElementBuilder[]
  builder(kind: string): ElementBuilder | undefined
}

export function createElementBuilderRegistry(
  builders: readonly ElementBuilder[],
): ElementBuilderRegistry {
  const registered = [...builders]
  const byKind = new Map<string, ElementBuilder>()
  for (const builder of registered) {
    if (byKind.has(builder.kind)) {
      throw new Error(`Element builder "${builder.kind}" is registered twice`)
    }
    byKind.set(builder.kind, builder)
  }
  return { builders: registered, builder: (kind) => byKind.get(kind) }
}

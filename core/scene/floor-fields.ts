import type { Floor } from '../model/types'

/** The fields of a floor that a node derivation reads, and nothing else of the floor. */
export type FloorFields<Field extends keyof Floor> = Readonly<Pick<Floor, Field>>

/** A copy of the listed fields of the floor, so a derivation from it cannot read any other. */
export function copyFloorFields<Field extends keyof Floor>(
  floor: Floor,
  fields: readonly Field[],
): FloorFields<Field> {
  const copy: Partial<Pick<Floor, Field>> = {}
  for (const field of fields) copy[field] = floor[field]
  return copy as FloorFields<Field>
}

/** Whether the floor still holds the copied value of every listed field. */
export function sameFloorFields<Field extends keyof Floor>(
  copy: FloorFields<Field>,
  floor: Floor,
  fields: readonly Field[],
): boolean {
  return fields.every((field) => Object.is(copy[field], floor[field]))
}

/**
 * Derives the node of an element from the element and the listed fields of its floor, and keeps it
 * while the element is the same object and every listed field has the same value. The derivation
 * receives only the copied fields, and its type names the fields it reads, so a derivation that
 * reads a field the list leaves out does not compile.
 */
export function cachedByFloorFields<const Field extends keyof Floor, Source extends object, Node>(
  fields: readonly Field[],
  derive: (floor: FloorFields<NoInfer<Field>>, source: Source) => Node,
): (floor: Floor, source: Source) => Node {
  const cache = new WeakMap<Source, { floor: FloorFields<Field>; node: Node }>()
  return (floor, source) => {
    const cached = cache.get(source)
    if (cached !== undefined && sameFloorFields(cached.floor, floor, fields)) return cached.node
    const copy = copyFloorFields(floor, fields)
    const node = derive(copy, source)
    cache.set(source, { floor: copy, node })
    return node
  }
}

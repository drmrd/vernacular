import type { CopiedId } from './painted-ids'

/** The number after the first id that repeats another: `floor-ground-2`. */
const FIRST_REPEAT_NUMBER = 2

/**
 * The id with the lowest number after it that gives an id not taken, which is taken from then on.
 * The same input gives the same id.
 */
export function takeFreeIdFrom(id: string, taken: Set<string | undefined>): string {
  let number = FIRST_REPEAT_NUMBER
  while (taken.has(`${id}-${number}`)) {
    number += 1
  }
  const freeId = `${id}-${number}`
  taken.add(freeId)
  return freeId
}

/** An item that got a new id, with the first item of the id that both had. */
export interface Repeat<T> {
  readonly first: T
  readonly later: T
}

/** The items in their order, each one that repeats an earlier id under a free id of its own. */
export function separateRepeats<T extends { readonly id: string }>(
  items: readonly T[],
  taken: Set<string | undefined>,
): { readonly items: T[]; readonly repeated: readonly Repeat<T>[] } {
  const firstById = new Map<string, T>()
  const repeated: Repeat<T>[] = []
  const separated = items.map((item): T => {
    const first = firstById.get(item.id)
    if (first === undefined) {
      firstById.set(item.id, item)
      return item
    }
    const later = { ...item, id: takeFreeIdFrom(item.id, taken) }
    repeated.push({ first, later })
    return later
  })
  return { items: separated, repeated }
}

/** For each repeat, the id that it had and the id that it has now. */
export function copiedIdsOf(repeated: readonly Repeat<{ readonly id: string }>[]): CopiedId[] {
  return repeated.map(({ first, later }) => ({ originalId: first.id, copyId: later.id }))
}

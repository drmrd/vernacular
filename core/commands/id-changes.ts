import type { IdChanges } from './change-set'

interface Identified {
  readonly id: string
}

/** One list as it is in the document before a change and in the document after it. */
export interface ListPair<Item> {
  readonly before: readonly Item[]
  readonly after: readonly Item[]
}

/**
 * The items of several lists that were created, changed, or removed, each id once. An id is changed
 * unless the same items are under it in the same lists, at the same places among the items that both
 * sides of a list hold. `isSame` answers for two items at one place.
 */
export function idChanges<Item extends Identified>(
  lists: readonly ListPair<Item>[],
  isSame: (one: Item, other: Item) => boolean,
): IdChanges {
  const touched = new Set(lists.flatMap((list) => touchedIds(list, isSame)))
  if (touched.size === 0) return { created: [], changed: [], removed: [] }
  const before = idsOf(lists.flatMap((list) => list.before))
  const after = idsOf(lists.flatMap((list) => list.after))
  const ids = [...touched]
  return {
    created: ids.filter((id) => !before.has(id)),
    changed: ids.filter((id) => before.has(id) && after.has(id)),
    removed: ids.filter((id) => !after.has(id)),
  }
}

function touchedIds<Item extends Identified>(
  { before, after }: ListPair<Item>,
  isSame: (one: Item, other: Item) => boolean,
): string[] {
  if (before === after) return []
  const idsBefore = idsOf(before)
  const idsAfter = idsOf(after)
  const keptBefore = before.filter(({ id }) => idsAfter.has(id))
  const keptAfter = after.filter(({ id }) => idsBefore.has(id))
  const isSameAt = (index: number): boolean => {
    const earlier = keptBefore[index]
    const later = keptAfter[index]
    return earlier !== undefined && later !== undefined && isSame(earlier, later)
  }
  const touched = [
    ...before.filter(({ id }) => !idsAfter.has(id)),
    ...after.filter(({ id }) => !idsBefore.has(id)),
    ...keptBefore.filter((_, index) => !isSameAt(index)),
    ...keptAfter.filter((_, index) => !isSameAt(index)),
  ]
  return touched.map(({ id }) => id)
}

function idsOf(items: readonly Identified[]): ReadonlySet<string> {
  return new Set(items.map(({ id }) => id))
}

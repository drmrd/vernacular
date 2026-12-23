import type { ElementRef } from '../elements/element-ref'
import { WALL_KIND_ID } from './wall-kind'

/** The wall that the item with this id stands on. Undefined when no item has the id. */
export function hostWallOf(
  items: readonly { id: string; hostWallId: string }[],
  id: string,
): ElementRef | undefined {
  const item = items.find((candidate) => candidate.id === id)
  return item && { kind: WALL_KIND_ID, id: item.hostWallId }
}

/** The items whose host wall was not removed. The same array when none was dropped. */
export function withoutItemsOnWalls<Item extends { hostWallId: string }>(
  items: Item[],
  removed: readonly ElementRef[],
): Item[] {
  const wallIds = new Set(removed.filter((ref) => ref.kind === WALL_KIND_ID).map((ref) => ref.id))
  const kept = items.filter((item) => !wallIds.has(item.hostWallId))
  return kept.length === items.length ? items : kept
}

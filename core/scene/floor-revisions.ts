import type { Floor } from '../model/types'

/**
 * The floor a cached node was derived on, with the revision of that floor at the time. The ceiling
 * height is compared as well, for a caller that derives a changed floor and raises no revision.
 */
export interface FloorStamp {
  readonly floorId: string
  readonly revision: number
  readonly defaultCeilingHeight: number
}

/**
 * Counts how often each floor was said to have changed. A weak map cannot be walked, so a cache
 * drops the nodes of a floor by comparing the stamp of an entry with the floor as it is now.
 */
export interface FloorRevisions {
  raise(floorIds: readonly string[]): void
  of(floorId: string): number
  stamp(floor: Floor): FloorStamp
  isCurrent(stamp: FloorStamp, floor: Floor): boolean
}

export function createFloorRevisions(): FloorRevisions {
  const revisions = new Map<string, number>()
  const of = (floorId: string): number => revisions.get(floorId) ?? 0
  return {
    raise(floorIds) {
      for (const floorId of floorIds) revisions.set(floorId, of(floorId) + 1)
    },
    of,
    stamp: ({ id, defaultCeilingHeight }) => ({
      floorId: id,
      revision: of(id),
      defaultCeilingHeight,
    }),
    isCurrent: ({ floorId, revision, defaultCeilingHeight }, floor) =>
      floorId === floor.id &&
      revision === of(floorId) &&
      defaultCeilingHeight === floor.defaultCeilingHeight,
  }
}

/**
 * Derives the node of an element that reads nothing but the element and the own fields of its
 * floor, and keeps it while the element is the same object on the same revision of the same floor.
 */
export function cachedPerFloor<Source extends object, Node>(
  revisions: FloorRevisions,
  derive: (floor: Floor, source: Source) => Node,
): (floor: Floor, source: Source) => Node {
  const cache = new WeakMap<Source, { stamp: FloorStamp; node: Node }>()
  return (floor, source) => {
    const cached = cache.get(source)
    if (cached !== undefined && revisions.isCurrent(cached.stamp, floor)) return cached.node
    const node = derive(floor, source)
    cache.set(source, { stamp: revisions.stamp(floor), node })
    return node
  }
}

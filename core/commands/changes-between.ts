import type { ElementKindRegistry } from '../elements/element-kind'
import type { ElementRef } from '../elements/element-ref'
import type { ElementStore } from '../elements/element-store'
import type { Floor, Project } from '../model/types'
import { NO_CHANGES } from './change-set'
import type { ChangeSet, IdChanges } from './change-set'
import { floorChanges, floorPairs } from './floor-changes'
import type { FloorPair } from './floor-changes'
import { idChanges } from './id-changes'
import type { ListPair } from './id-changes'

interface StoredElement {
  readonly id: string
}

interface Documents {
  readonly before: Partial<Project>
  readonly after: Partial<Project>
  readonly floors: readonly FloorPair[]
}

/**
 * What differs between two documents. An element differs by the identity of its object, by its list,
 * or by its place there, and a floor by its place or by the content of a field of its own. A list
 * that a document leaves out reads as empty.
 */
export function changesBetween(
  before: Partial<Project>,
  after: Partial<Project>,
  kinds: ElementKindRegistry,
): ChangeSet {
  const floors: ListPair<Floor> = { before: before.floors ?? [], after: after.floors ?? [] }
  const documents = { before, after, floors: floorPairs(floors) }
  const changesOfKinds = kinds.kinds.map(({ id: kind, store }) => {
    const ids = idChanges(store === undefined ? [] : elementLists(documents, store), Object.is)
    return { kind, ids }
  })
  const refs = (change: keyof IdChanges): ElementRef[] =>
    changesOfKinds.flatMap(({ kind, ids }) => ids[change].map((id) => ({ kind, id })))
  return {
    ...NO_CHANGES,
    created: refs('created'),
    changed: refs('changed'),
    removed: refs('removed'),
    floors: floorChanges(floors, floorListKeys(kinds)),
  }
}

/** The lists that hold the elements of one kind, each as it is in the two documents. */
function elementLists(
  { before, after, floors }: Documents,
  store: ElementStore,
): readonly ListPair<StoredElement>[] {
  if ('projectList' in store) {
    return [{ before: before[store.projectList] ?? [], after: after[store.projectList] ?? [] }]
  }
  return floors.map((floor) => ({
    before: floor.before?.[store.floorList] ?? [],
    after: floor.after?.[store.floorList] ?? [],
  }))
}

function floorListKeys({ kinds }: ElementKindRegistry): ReadonlySet<string> {
  return new Set(
    kinds.flatMap(({ store }) => (store && 'floorList' in store ? store.floorList : [])),
  )
}

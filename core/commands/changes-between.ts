import type { ElementKindRegistry } from '../elements/element-kind'
import type { ElementRef } from '../elements/element-ref'
import type { ElementStore } from '../elements/element-store'
import type { Floor, Project } from '../model/types'
import type { ChangeSet, IdChanges } from './change-set'
import { patchBetween, restoreAfter, restoreBefore } from './document-patch'
import type { DocumentPatch } from './document-patch'
import { floorChanges, floorPairs } from './floor-changes'
import type { FloorPair } from './floor-changes'
import { idChanges } from './id-changes'
import type { ListPair } from './id-changes'
import { changedParts } from './part-changes'
import { sameContentAtEveryDepth } from './same-content'

interface StoredElement {
  readonly id: string
}

interface Documents {
  readonly before: Partial<Project>
  readonly after: Partial<Project>
  readonly floors: readonly FloorPair[]
}

/**
 * What differs between two documents. An element differs by its content at every depth, by its list,
 * or by its place there, and a floor by its place or by the content of a field of its own. A list
 * that a document leaves out reads as empty. Every other top-level key is a part, so the result is
 * empty only for two documents with the same content.
 */
export function changesBetween(
  before: Partial<Project>,
  after: Partial<Project>,
  kinds: ElementKindRegistry,
): ChangeSet {
  const floors: ListPair<Floor> = { before: before.floors ?? [], after: after.floors ?? [] }
  const documents = { before, after, floors: floorPairs(floors) }
  const changesOfKinds = kinds.kinds.map(({ id: kind, store }) => {
    const ids = idChanges(
      store === undefined ? [] : elementLists(documents, store),
      sameContentAtEveryDepth,
    )
    return { kind, ids }
  })
  const refs = (change: keyof IdChanges): ElementRef[] =>
    changesOfKinds.flatMap(({ kind, ids }) => ids[change].map((id) => ({ kind, id })))
  return {
    created: refs('created'),
    changed: refs('changed'),
    removed: refs('removed'),
    floors: floorChanges(floors, floorListKeys(kinds)),
    parts: changedParts(partsPatch(before, after, kinds)),
  }
}

/** A reader of what a change did to a project, for a dispatcher, which knows no kinds itself. */
export function projectChangeReader(
  kinds: ElementKindRegistry,
): (patch: DocumentPatch) => ChangeSet {
  return (patch) => {
    const before: Partial<Project> = {}
    const after: Partial<Project> = {}
    restoreBefore(before, patch)
    restoreAfter(after, patch)
    return changesBetween(before, after, kinds)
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

/** The change of each top-level key that holds neither the floors nor the elements of a kind. */
function partsPatch(
  before: Partial<Project>,
  after: Partial<Project>,
  { kinds }: ElementKindRegistry,
): DocumentPatch {
  const elementKeys = new Set<string>(
    kinds.flatMap(({ store }) => (store && 'projectList' in store ? store.projectList : [])),
  )
  return patchBetween(before, after).filter(({ key }) => key !== 'floors' && !elementKeys.has(key))
}

function floorListKeys({ kinds }: ElementKindRegistry): ReadonlySet<string> {
  return new Set(
    kinds.flatMap(({ store }) => (store && 'floorList' in store ? store.floorList : [])),
  )
}

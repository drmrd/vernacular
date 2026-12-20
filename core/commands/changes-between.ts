import type { ElementKindRegistry } from '../elements/element-kind'
import type { ElementRef } from '../elements/element-ref'
import type { ElementStore } from '../elements/element-store'
import type { Project } from '../model/types'
import { sameItems } from '../scene/same-items'
import { NO_CHANGES } from './change-set'
import type { ChangeSet, IdChanges } from './change-set'

interface StoredElement {
  readonly id: string
}

/**
 * The elements that differ between two documents, by id and by the identity of their objects. A
 * slice that a document leaves out reads as empty.
 */
export function changesBetween(
  before: Partial<Project>,
  after: Partial<Project>,
  kinds: ElementKindRegistry,
): ChangeSet {
  const changesOfKinds = kinds.kinds.map(({ id: kind, store }) => {
    const ids = idChanges(storedElements(before, store), storedElements(after, store))
    return { kind, ids }
  })
  const refs = (change: keyof IdChanges): ElementRef[] =>
    changesOfKinds.flatMap(({ kind, ids }) => ids[change].map((id) => ({ kind, id })))
  return {
    ...NO_CHANGES,
    created: refs('created'),
    changed: refs('changed'),
    removed: refs('removed'),
  }
}

function storedElements(
  project: Partial<Project>,
  store: ElementStore | undefined,
): readonly StoredElement[] {
  if (store === undefined || !('floorList' in store)) return []
  return (project.floors ?? []).flatMap<StoredElement>((floor) => floor[store.floorList] ?? [])
}

function idChanges(before: readonly StoredElement[], after: readonly StoredElement[]): IdChanges {
  const elementsBefore = elementsById(before)
  const elementsAfter = elementsById(after)
  const isChanged = ([id, later]: [string, readonly StoredElement[]]): boolean => {
    const earlier = elementsBefore.get(id)
    return earlier !== undefined && !sameItems(earlier, later)
  }
  return {
    created: [...elementsAfter.keys()].filter((id) => !elementsBefore.has(id)),
    changed: [...elementsAfter].filter(isChanged).map(([id]) => id),
    removed: [...elementsBefore.keys()].filter((id) => !elementsAfter.has(id)),
  }
}

/** Every element of each id, since a loaded document can hold one id on two floors. */
function elementsById(
  elements: readonly StoredElement[],
): ReadonlyMap<string, readonly StoredElement[]> {
  const byId = new Map<string, StoredElement[]>()
  for (const element of elements) {
    const sameId = byId.get(element.id)
    if (sameId === undefined) byId.set(element.id, [element])
    else sameId.push(element)
  }
  return byId
}

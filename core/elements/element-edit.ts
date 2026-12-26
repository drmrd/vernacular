import type { Point, Project } from '../model/types'
import type { ElementKindRegistry } from './element-kind'
import type { ElementRef } from './element-ref'
import type { ElementStore } from './element-store'

export interface ElementEditFields {
  /** The project without the elements of this kind that `ids` name. Pure. */
  remove?(project: Project, ids: readonly string[]): Project
  /** The project with the elements of this kind that `ids` name moved by `delta`. Pure. */
  translate?(project: Project, ids: readonly string[], delta: Point): Project
}

/** The references whose kind is registered and has `remove`, in their order. */
export function removableElements(
  kinds: ElementKindRegistry,
  elements: readonly ElementRef[],
): ElementRef[] {
  return elements.filter((element) => kinds.kind(element.kind)?.remove !== undefined)
}

/** The references whose kind is registered and has `translate`, in their order. */
export function translatableElements(
  kinds: ElementKindRegistry,
  elements: readonly ElementRef[],
): ElementRef[] {
  return elements.filter((element) => kinds.kind(element.kind)?.translate !== undefined)
}

function isStored(project: Readonly<Project>, store: ElementStore, id: string): boolean {
  const lists: readonly (readonly { id: string }[] | undefined)[] =
    'projectList' in store
      ? [project[store.projectList]]
      : project.floors.map((floor) => floor[store.floorList])
  return lists.some((list) => list?.some((item) => item.id === id))
}

/**
 * The references without those to elements that the project no longer stores, in their order. A
 * reference of a kind without a store, such as a room, stays.
 */
export function withoutMissingElements(
  project: Readonly<Project>,
  kinds: ElementKindRegistry,
  elements: readonly ElementRef[],
): ElementRef[] {
  return elements.filter(({ kind, id }) => {
    const store = kinds.kind(kind)?.store
    return store === undefined || isStored(project, store, id)
  })
}

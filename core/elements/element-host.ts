import type { Project } from '../model/types'
import { translatableElements } from './element-edit'
import type { ElementKindRegistry } from './element-kind'
import { elementKey, type ElementRef } from './element-ref'

/** The fields of a kind whose elements stand on an element of another kind. */
export interface ElementHostFields {
  /** The element that the named element stands on. Undefined for an id that names none. */
  hostOf?(project: Project, id: string): ElementRef | undefined
  /** The project without the elements of this kind that stood on a removed element. Pure. */
  withoutHosted?(project: Project, removed: readonly ElementRef[]): Project
}

/** The project after every kind dropped the elements that stood on a removed element. */
export function withoutHostedElements(
  kinds: ElementKindRegistry,
  project: Project,
  removed: readonly ElementRef[],
): Project {
  return kinds.kinds.reduce(
    (remaining, kind) => kind.withoutHosted?.(remaining, removed) ?? remaining,
    project,
  )
}

/**
 * The elements without those that stand on another of them that can move. A hosted element follows
 * its host, so a move of both moves it once.
 */
export function withoutElementsThatFollowTheirHost(
  kinds: ElementKindRegistry,
  project: Project,
  elements: readonly ElementRef[],
): ElementRef[] {
  const moved = new Set(translatableElements(kinds, elements).map(elementKey))
  return elements.filter(({ kind, id }) => {
    const host = kinds.kind(kind)?.hostOf?.(project, id)
    return host === undefined || !moved.has(elementKey(host))
  })
}

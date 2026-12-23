import {
  withoutElementsThatFollowTheirHost,
  withoutHostedElements,
} from '../../elements/element-host'
import type { ElementKind, ElementKindRegistry } from '../../elements/element-kind'
import type { ElementRef } from '../../elements/element-ref'
import { requireRule } from '../../model/require-rule'
import type { Point, Project } from '../../model/types'
import type { CommandHandler, CommandOf } from '../command'
import type { CommandRegistrar } from '../command-registry'

export const REMOVE_ELEMENTS = 'elements/remove'

export interface RemoveElementsParams {
  elements: ElementRef[]
}

/** One command that removes every named element. */
export function removeElements(
  elements: readonly ElementRef[],
): CommandOf<ElementCommands, typeof REMOVE_ELEMENTS> {
  return {
    type: REMOVE_ELEMENTS,
    params: { elements: [...elements] },
    description: 'Delete',
  }
}

export const TRANSLATE_ELEMENTS = 'elements/translate'

export interface TranslateElementsParams {
  elements: ElementRef[]
  delta: Point
}

/** One command that moves every named element by `delta`. */
export function translateElements(
  elements: readonly ElementRef[],
  delta: Point,
): CommandOf<ElementCommands, typeof TRANSLATE_ELEMENTS> {
  return {
    type: TRANSLATE_ELEMENTS,
    params: { elements: [...elements], delta },
    description: 'Move',
  }
}

/** Groups ids by kind, throwing for any kind missing from the registry. */
function registeredIdsByKind(
  kinds: ElementKindRegistry,
  elements: readonly ElementRef[],
): Map<string, string[]> {
  const grouped = new Map<string, string[]>()
  for (const element of elements) {
    if (kinds.kind(element.kind) === undefined) {
      throw new Error(`Element kind "${element.kind}" is not registered`)
    }
    const ids = grouped.get(element.kind)
    if (ids === undefined) {
      grouped.set(element.kind, [element.id])
    } else {
      ids.push(element.id)
    }
  }
  return grouped
}

/** Writes the top-level slices that differ in `next` and deletes the keys `next` lacks. */
function assignChangedSlices<S extends object>(state: S, next: S): void {
  const keys = Object.keys(next) as (keyof S)[]
  for (const key of keys) {
    if (state[key] !== next[key]) {
      state[key] = next[key]
    }
  }
  for (const key of Object.keys(state) as (keyof S)[]) {
    if (!(key in next)) {
      delete state[key]
    }
  }
}

type KindStep = (kind: ElementKind, project: Project, ids: string[]) => Project

/**
 * Groups the elements by kind (throwing for an unregistered kind) and returns a walk that applies
 * a step to each kind with ids, in registry order, then writes the result into the given state.
 */
function walkKinds(
  kinds: ElementKindRegistry,
  elements: readonly ElementRef[],
): (state: Project, step: KindStep) => void {
  const grouped = registeredIdsByKind(kinds, elements)
  return (state, step) => {
    let next = state
    for (const kind of kinds.kinds) {
      const ids = grouped.get(kind.id)
      if (ids !== undefined) {
        next = step(kind, next, ids)
      }
    }
    assignChangedSlices(state, next)
  }
}

function removeElementsHandler(
  kinds: ElementKindRegistry,
): CommandHandler<Project, RemoveElementsParams> {
  return {
    apply(state, params) {
      walkKinds(kinds, params.elements)(state, (kind, project, ids) =>
        kind.remove === undefined ? project : kind.remove(project, ids),
      )
      assignChangedSlices(state, withoutHostedElements(kinds, state, params.elements))
    },
  }
}

function translateElementsHandler(
  kinds: ElementKindRegistry,
): CommandHandler<Project, TranslateElementsParams> {
  return {
    apply(state, params) {
      const { delta } = params
      requireRule(
        Number.isFinite(delta.x) && Number.isFinite(delta.y),
        'element/translation-finite',
        'Translation delta must be finite',
      )
      const elements = withoutElementsThatFollowTheirHost(kinds, state, params.elements)
      const walk = walkKinds(kinds, elements)
      if (delta.x === 0 && delta.y === 0) {
        return
      }
      walk(state, (kind, project, ids) =>
        kind.translate === undefined ? project : kind.translate(project, ids, delta),
      )
    },
  }
}

export interface ElementCommands {
  [REMOVE_ELEMENTS]: RemoveElementsParams
  [TRANSLATE_ELEMENTS]: TranslateElementsParams
}

export function registerElementCommands(
  registry: CommandRegistrar<Project, ElementCommands>,
  kinds: ElementKindRegistry,
): void {
  registry.register(REMOVE_ELEMENTS, removeElementsHandler(kinds))
  registry.register(TRANSLATE_ELEMENTS, translateElementsHandler(kinds))
}

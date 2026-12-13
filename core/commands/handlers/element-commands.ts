import type { ElementKindRegistry } from '../../elements/element-kind'
import type { ElementRef } from '../../elements/element-ref'
import { requireRule } from '../../model/require-rule'
import type { Point, Project } from '../../model/types'
import type { Command, CommandHandler } from '../command'
import type { CommandRegistry } from '../command-registry'

export const REMOVE_ELEMENTS = 'elements/remove'

export interface RemoveElementsParams {
  elements: ElementRef[]
}

/** One command that removes every named element. */
export function removeElements(elements: readonly ElementRef[]): Command<RemoveElementsParams> {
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
): Command<TranslateElementsParams> {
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

function removeElementsHandler(
  kinds: ElementKindRegistry,
): CommandHandler<Project, RemoveElementsParams> {
  return {
    apply(state, params) {
      const grouped = registeredIdsByKind(kinds, params.elements)
      let next = state
      for (const kind of kinds.kinds) {
        const ids = grouped.get(kind.id)
        if (ids !== undefined && kind.remove !== undefined) {
          next = kind.remove(next, ids)
        }
      }
      assignChangedSlices(state, next)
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
        'Translation delta must be finite',
      )
      const grouped = registeredIdsByKind(kinds, params.elements)
      if (delta.x === 0 && delta.y === 0) return
      let next = state
      for (const kind of kinds.kinds) {
        const ids = grouped.get(kind.id)
        if (ids !== undefined && kind.translate !== undefined) {
          next = kind.translate(next, ids, delta)
        }
      }
      assignChangedSlices(state, next)
    },
  }
}

export function registerElementCommands(
  registry: CommandRegistry<Project>,
  kinds: ElementKindRegistry,
): CommandRegistry<Project> {
  return registry
    .register(REMOVE_ELEMENTS, removeElementsHandler(kinds))
    .register(TRANSLATE_ELEMENTS, translateElementsHandler(kinds))
}

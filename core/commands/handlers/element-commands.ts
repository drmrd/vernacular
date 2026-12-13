import type { ElementKindRegistry } from '../../elements/element-kind'
import type { ElementRef } from '../../elements/element-ref'
import type { Project } from '../../model/types'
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

function idsByKind(
  kinds: ElementKindRegistry,
  elements: readonly ElementRef[],
): Map<string, string[]> {
  const grouped = new Map<string, string[]>()
  for (const element of elements) {
    if (kinds.kind(element.kind) === undefined) {
      throw new Error(`Element kind "${element.kind}" is not registered`)
    }
    grouped.set(element.kind, [...(grouped.get(element.kind) ?? []), element.id])
  }
  return grouped
}

/** Writes the top-level slices that differ in `next` and deletes the keys `next` lacks. */
function assignChangedSlices(state: Project, next: Project): void {
  const target = state as unknown as Record<string, unknown>
  const source = next as unknown as Record<string, unknown>
  for (const key of Object.keys(source)) {
    if (target[key] !== source[key]) {
      target[key] = source[key]
    }
  }
  for (const key of Object.keys(target)) {
    if (!(key in source)) {
      delete target[key]
    }
  }
}

function removeElementsHandler(
  kinds: ElementKindRegistry,
): CommandHandler<Project, RemoveElementsParams> {
  return {
    apply(state, params) {
      const grouped = idsByKind(kinds, params.elements)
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

export function registerElementCommands(
  registry: CommandRegistry<Project>,
  kinds: ElementKindRegistry,
): CommandRegistry<Project> {
  return registry.register(REMOVE_ELEMENTS, removeElementsHandler(kinds))
}

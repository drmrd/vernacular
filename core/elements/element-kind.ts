import type { Project } from '../model/types'
import type { FloorPlanGeometry } from '../topology/floor-plan-geometry'
import type { ElementSceneNode } from './element-scene-node'
import { isValidKindId } from './element-ref'

export interface DerivationContext {
  readonly planGeometry: readonly FloorPlanGeometry[]
}

export type NodeDeriver<Node extends ElementSceneNode> = (
  project: Project,
  context: DerivationContext,
) => readonly Node[]

export interface ElementKind<Node extends ElementSceneNode = ElementSceneNode> {
  readonly id: string
  createNodeDeriver(): NodeDeriver<Node>
}

export interface ElementKindRegistry {
  readonly kinds: readonly ElementKind[]
  kind(id: string): ElementKind | undefined
}

function assertValidKindId(id: string): void {
  if (!isValidKindId(id)) {
    throw new Error(`Element kind id "${id}" is not valid`)
  }
}

export function createElementKindRegistry(kinds: readonly ElementKind[]): ElementKindRegistry {
  const kindsById = new Map<string, ElementKind>()
  for (const kind of kinds) {
    assertValidKindId(kind.id)
    if (kindsById.has(kind.id)) {
      throw new Error(`Element kind "${kind.id}" is registered twice`)
    }
    kindsById.set(kind.id, kind)
  }
  return {
    kinds: [...kinds],
    kind: (id) => kindsById.get(id),
  }
}

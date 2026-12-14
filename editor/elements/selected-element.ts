// editor/elements/selected-element.ts
import { nodesOf, sameElement } from '../../core'
import type {
  ElementKind,
  ElementKindRegistry,
  ElementRef,
  ElementSceneNode,
  SceneGraph,
} from '../../core'

export interface SelectedElement {
  readonly element: ElementRef
  readonly kind: ElementKind
  readonly nodes: readonly ElementSceneNode[]
}

/** The one selected element with its kind and its nodes, or null. */
export function singleSelectedElement(
  elements: readonly ElementRef[],
  graph: Pick<SceneGraph, 'elements'>,
  kinds: ElementKindRegistry,
): SelectedElement | null {
  const [element] = elements
  if (elements.length !== 1 || element === undefined) return null
  const kind = kinds.kind(element.kind)
  if (kind === undefined) return null
  const nodes = nodesOf(graph, kind).filter((node) => sameElement(node.element, element))
  return nodes.length === 0 ? null : { element, kind, nodes }
}

/** The node on the given floor, else the first node. */
export function nodeForFloor(
  nodes: readonly ElementSceneNode[],
  floorId: string | null,
): ElementSceneNode | undefined {
  return nodes.find((node) => node.floorId === floorId) ?? nodes[0]
}

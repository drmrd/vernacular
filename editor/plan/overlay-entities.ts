import {
  elementKey,
  type ElementRef,
  type ElementSceneNode,
  type Point,
  type UnitPreferences,
} from '../../core'
import { elementAnchor } from './overlay-anchor'
import { measureClause } from './overlay-label'
import type { PlanSelectables } from './plan-hit-test'

export interface OverlayEntity {
  element: ElementRef
  /** The element key. */
  id: string
  kind: string
  label: string
  anchor: Point
  selected: boolean
}

export interface OverlaySource extends PlanSelectables {
  readonly labels: ReadonlyMap<string, string>
  readonly selectedKeys: ReadonlySet<string>
  readonly preferences: UnitPreferences
}

/** The first node of each element, so a stack with a node on two floors has one proxy. */
function firstNodePerElement(nodes: readonly ElementSceneNode[]): ElementSceneNode[] {
  const firstNodeByKey = new Map<string, ElementSceneNode>()
  for (const node of nodes) {
    const key = elementKey(node.element)
    if (!firstNodeByKey.has(key)) firstNodeByKey.set(key, node)
  }
  return [...firstNodeByKey.values()]
}

/** Projects every drawn element node into an overlay entity, in registry order and then node order. */
export function overlayEntities(source: OverlaySource): OverlayEntity[] {
  const { graph, kinds, hiddenNodeIds, labels, selectedKeys, preferences } = source
  return kinds.kinds.flatMap((kind) =>
    firstNodePerElement(
      (graph.elements[kind.id] ?? []).filter((node) => !hiddenNodeIds.has(node.id)),
    ).map((node) => {
      const key = elementKey(node.element)
      return {
        element: node.element,
        id: key,
        kind: node.kind,
        label: `${labels.get(key) ?? key}${measureClause(node, preferences) ?? ''}`,
        anchor: elementAnchor(node, kind),
        selected: selectedKeys.has(key),
      }
    }),
  )
}

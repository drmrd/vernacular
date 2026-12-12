import type { ElementKindRegistry } from '../elements/element-kind'
import type { PlacedPlanPrimitive, PlanContext } from '../elements/plan-primitive'
import { nodesOf } from './nodes-of'
import type { SceneGraph } from './scene-graph'

/**
 * The plan primitives of every element node: kinds in registry order, then each kind's nodes in
 * node order, then the primitives in the order the kind returns them. Nodes of a kind that is
 * absent from the registry are skipped.
 */
export function elementPlanPrimitives(
  graph: Pick<SceneGraph, 'elements'>,
  kinds: ElementKindRegistry,
  context: PlanContext,
): readonly PlacedPlanPrimitive[] {
  return kinds.kinds.flatMap((kind) =>
    nodesOf(graph, kind).flatMap((node) =>
      kind.planPrimitives(node, context).map((primitive) => ({ nodeId: node.id, primitive })),
    ),
  )
}

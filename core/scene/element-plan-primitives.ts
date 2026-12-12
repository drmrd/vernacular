import type { ElementKindRegistry } from '../elements/element-kind'
import type { PlacedPlanPrimitive, PlanContext } from '../elements/plan-primitive'
import { nodesOf } from './nodes-of'
import type { SceneGraph } from './scene-graph'

/** The plan primitives of every element node, in registry order, then node order. */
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

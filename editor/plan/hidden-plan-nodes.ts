import {
  planPrimitivesWithoutRoofLines,
  type PlacedPlanPrimitive,
  type SceneGraph,
} from '../../core'
import type { ViewOverlayValue } from '../viewport/view-overlay-context'

/** What the header's view toggles currently show, as the draw reads it. */
export type OverlayVisibility = Pick<
  ViewOverlayValue,
  'showGrid' | 'showDimensions' | 'showRoofLines'
>

/** What decides which nodes the plan does not draw: the graph, the placed primitives, and the view toggles. */
export interface PlanVisibility {
  readonly graph: Pick<SceneGraph, 'dimensions' | 'underlays'>
  readonly primitives: readonly PlacedPlanPrimitive[]
  readonly overlay: OverlayVisibility
}

/** The element primitives the view toggles leave drawn; what is above the walls and is no roof line stays. */
export function shownElementPrimitives(
  primitives: readonly PlacedPlanPrimitive[],
  overlay: OverlayVisibility,
): readonly PlacedPlanPrimitive[] {
  return overlay.showRoofLines ? primitives : planPrimitivesWithoutRoofLines(primitives)
}

/**
 * The nodes the plan does not draw: nodes whose primitives a toggle removed, every dimension when
 * dimensions are hidden, and every underlay switched off. A node with no primitives is never hidden.
 */
export function hiddenPlanNodeIds(visibility: PlanVisibility): ReadonlySet<string> {
  const { graph, primitives, overlay } = visibility
  const shown = new Set(shownElementPrimitives(primitives, overlay).map(({ nodeId }) => nodeId))
  const hidden = new Set(
    primitives.map(({ nodeId }) => nodeId).filter((nodeId) => !shown.has(nodeId)),
  )
  if (!overlay.showDimensions) {
    graph.dimensions.forEach((dimension) => hidden.add(dimension.id))
  }
  graph.underlays.filter(({ visible }) => !visible).forEach(({ id }) => hidden.add(id))
  return hidden
}

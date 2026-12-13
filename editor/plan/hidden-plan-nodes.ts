import { planPrimitivesWithoutLayer, type PlacedPlanPrimitive, type SceneGraph } from '../../core'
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

/** The element primitives the view toggles leave drawn; the roof lines are the whole layer above the walls. */
export function shownElementPrimitives(
  primitives: readonly PlacedPlanPrimitive[],
  overlay: OverlayVisibility,
): readonly PlacedPlanPrimitive[] {
  return overlay.showRoofLines ? primitives : planPrimitivesWithoutLayer(primitives, 'aboveWalls')
}

/**
 * The nodes the plan does not draw: every dimension when dimensions are hidden, and every underlay switched
 * off, and every node whose primitives were all removed by a view toggle. A node with no primitives is never hidden.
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

import { BUILTIN_ELEMENT_KINDS, type Point, type SceneGraph } from '../../core'
import { catchDistanceMm } from './catch-distance'
import { planClickTarget } from './plan-click-target'
import type { Viewport } from './viewport'

/** The click target of a plan that draws every node of the graph, as the plan view hands it to a drag. */
export function clickTargetOver(graph: SceneGraph, viewport: Viewport) {
  const selectables = { graph, kinds: BUILTIN_ELEMENT_KINDS, hiddenNodeIds: new Set<string>() }
  return (world: Point) => planClickTarget(selectables, world, catchDistanceMm(viewport))
}

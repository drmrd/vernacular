import { sceneGraphOf, type SceneGraph } from '../../core'

/** The graph without its underlays: what a marquee can take and what zoom to fit frames. */
export function withoutBackdrop(graph: SceneGraph): SceneGraph {
  return sceneGraphOf({ ...graph, underlays: [] })
}

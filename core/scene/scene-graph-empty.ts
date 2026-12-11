import type { SceneGraph } from './scene-graph'

const TWO_DIMENSIONAL_KIND_IDS: ReadonlySet<string> = new Set(['underlay', 'dimension'])

/**
 * Reports whether a scene graph carries renderable 3D geometry. Every element kind in the graph
 * counts except the 2D-only ones: underlays are references and dimensions are annotations, so a
 * graph holding only those still reads as empty.
 */
export function sceneGraphHasGeometry(graph: SceneGraph): boolean {
  return Object.entries(graph.elements).some(
    ([kindId, nodes]) => !TWO_DIMENSIONAL_KIND_IDS.has(kindId) && nodes.length > 0,
  )
}

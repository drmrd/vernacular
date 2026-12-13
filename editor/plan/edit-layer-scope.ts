import { sceneGraphOf, type SceneGraph } from '../../core'
import type { EditLayer } from '../tools/edit-layer-context'

/**
 * Narrow a scene graph to only the active edit layer's selectable collections.
 *
 * Selection-finding code (hit-test, marquee, hover) discovers candidates from
 * the scene graph, so emptying a collection makes its elements inert: they
 * remain visible elsewhere (this projection is not what gets rendered) but
 * cannot be selected while another layer is active. Only the selectable
 * collections are gated; `nodes`, `underlays`, and `stairs`, and the stacks,
 * roofs, and porches in the `elements` map, always pass through unchanged. The
 * `'all'` layer preserves today's behavior by returning the scene unchanged.
 */
export function scopeSceneToLayer(scene: SceneGraph, layer: EditLayer): SceneGraph {
  switch (layer) {
    case 'all':
      return scene
    case 'walls':
      // Rooms are wall-derived regions, so keep them selectable here: naming a
      // room or setting its style is structural work alongside the walls.
      return sceneGraphOf({ ...scene, openings: [], dimensions: [], furniture: [] })
    case 'openings':
      return sceneGraphOf({ ...scene, walls: [], rooms: [], dimensions: [], furniture: [] })
    case 'furniture':
      return sceneGraphOf({ ...scene, walls: [], rooms: [], openings: [], dimensions: [] })
    case 'annotations':
      return sceneGraphOf({ ...scene, walls: [], rooms: [], openings: [], furniture: [] })
  }
}

import {
  DIMENSION_KIND_ID,
  FURNITURE_KIND_ID,
  OPENING_KIND_ID,
  ROOM_KIND_ID,
  sceneGraphOf,
  WALL_KIND_ID,
  type SceneGraph,
} from '../../core'
import type { EditLayer } from '../tools/edit-layer-context'

interface LayeredKind {
  readonly kindId: string
  /** The scene graph collection of the kind. */
  readonly collection: 'walls' | 'rooms' | 'openings' | 'furniture' | 'dimensions'
  /** The one layer, besides `'all'`, that the kind is on. */
  readonly layer: Exclude<EditLayer, 'all'>
}

/** The kinds that the edit layers divide among them. Every other kind is on every layer. */
const LAYERED_KINDS: readonly LayeredKind[] = [
  { kindId: WALL_KIND_ID, collection: 'walls', layer: 'walls' },
  // Rooms are wall-derived regions, so keep them selectable with the walls: naming a
  // room or setting its style is structural work alongside the walls.
  { kindId: ROOM_KIND_ID, collection: 'rooms', layer: 'walls' },
  { kindId: OPENING_KIND_ID, collection: 'openings', layer: 'openings' },
  { kindId: FURNITURE_KIND_ID, collection: 'furniture', layer: 'furniture' },
  { kindId: DIMENSION_KIND_ID, collection: 'dimensions', layer: 'annotations' },
]

/** The layered kinds that the edit layer leaves visible but inert. */
function kindsOffLayer(layer: EditLayer): readonly LayeredKind[] {
  return LAYERED_KINDS.filter((kind) => layer !== 'all' && kind.layer !== layer)
}

/** True when elements of the kind can be selected and dragged under the edit layer. */
export function isOnLayer(kindId: string, layer: EditLayer): boolean {
  return !kindsOffLayer(layer).some((kind) => kind.kindId === kindId)
}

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
  if (layer === 'all') {
    return scene
  }
  const emptied = Object.fromEntries(kindsOffLayer(layer).map(({ collection }) => [collection, []]))
  return sceneGraphOf({ ...scene, ...emptied })
}

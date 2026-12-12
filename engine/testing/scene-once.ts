import type { SceneGraph } from '../../core'
import { BUILTIN_ELEMENT_BUILDERS } from '../scene-view/builtin-builders'
import type { SceneRoot } from '../scene-view/scene-types'
import {
  createSceneView,
  type SceneExtent,
  type SceneView,
  type SceneViewInput,
} from '../scene-view/scene-view'

/** What one update of a fresh scene view drew: its root, its extent, and the view itself. */
export interface SceneOnce {
  root: SceneRoot
  extent: SceneExtent
  view: SceneView
}

/**
 * The scene a fresh view draws for `graph` after one update with the built-in builders, the edge
 * overlay off and the roof shown unless `options` says otherwise. The view is returned too, for a
 * test that frees it or picks through it.
 */
export function sceneOnce(
  graph: SceneGraph,
  options: Partial<Omit<SceneViewInput, 'graph'>> = {},
): SceneOnce {
  const view = createSceneView({ builders: BUILTIN_ELEMENT_BUILDERS })
  view.update({ edgeOverlay: false, showRoof: true, ...options, graph })
  return { root: view.root, extent: view.extent, view }
}

import type { ScopedSceneGraph } from '../../core'
import {
  BUILTIN_ELEMENT_BUILDERS,
  createSceneView,
  type FramedScene,
  type SceneRoot,
  type SceneView,
  type SceneViewInput,
} from '../../engine'

/** One update of a view: the graph, and any other input that differs from the defaults. */
export type SceneUpdate = Partial<SceneViewInput> & { graph: ScopedSceneGraph }

/** A fresh scene view over the built-in builders. */
export function builtinView(): SceneView {
  return createSceneView({ builders: BUILTIN_ELEMENT_BUILDERS })
}

/**
 * Updates `view` with the edge overlay off and the roof shown unless `update` says otherwise, and
 * returns the root with the extent the view now reports.
 */
export function updateAndFrame(view: SceneView, update: SceneUpdate): FramedScene {
  view.update({ edgeOverlay: false, showRoof: true, ...update })
  return { root: view.root, ...view.extent }
}

/**
 * The root a fresh scene view draws for `graph` after one update with the built-in builders, the
 * edge overlay off and the roof shown: the bridge's way to `sceneOnce`, which test support here
 * cannot import from the engine's testing entry.
 */
export function viewRootOnce(graph: ScopedSceneGraph): SceneRoot {
  const view = builtinView()
  const { root } = updateAndFrame(view, { graph })
  view.dispose()
  return root
}

import { pickSceneAt, type SceneRoot, type SceneView } from '../../engine'

/**
 * The pick a scene view gives, over a root a test built itself: a click picks what lies under it
 * in `root`, as the view picks in the scene it shows.
 */
export function pickIn(root: SceneRoot): SceneView['pick'] {
  return (request) => pickSceneAt({ ...request, root })
}

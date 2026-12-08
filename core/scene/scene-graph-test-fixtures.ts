import type { SceneGraph } from './scene-graph'
import { sceneGraph } from './scene-node-test-support'

/** A scene graph with every entity collection empty, as a base for fixture assembly. */
export function emptySceneGraph(): SceneGraph {
  return sceneGraph({
    nodes: [],
    walls: [],
    rooms: [],
    underlays: [],
    openings: [],
    dimensions: [],
    stairs: [],
    furniture: [],
  })
}

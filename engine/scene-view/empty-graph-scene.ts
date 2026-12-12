import * as THREE from 'three'

import { frameSceneCamera, type SceneGraph, type SurfaceTreatment } from '../../core'
import type { EdgeOverlayOptions } from '../scene/edge-overlay'
import { addGroundPlane } from '../scene/ground-plane'
import { enrollNearWallTargets } from '../scene/near-wall-transparency-enrollment'
import { sceneBounds } from '../scene/scene-bounds'
import { markShadowCasters } from '../scene/shadow-casters'
import type { SurfaceImages } from '../materials/surface-image'
import type { TextureAppearance } from '../loaders/image-texture-loader'
import {
  floorTopWorld,
  refreshGroundPlane,
  type FramedScene,
  type FramedSceneOptions,
} from './framed-scene'
import type { RetiredResources } from './retired-resources'

type Paint = Record<string, SurfaceTreatment>

/** What the scene of a graph with no floors is built from: the graph, paint, and images. */
export interface EmptyGraphInputs {
  graph: SceneGraph
  paint: Paint
  images: SurfaceImages
}

/** The scene of a graph with no floors, kept with its inputs so a reconcile with the same
 *  references (a StrictMode double render) returns it untouched. */
export interface EmptyGraphScene extends EmptyGraphInputs {
  framed: FramedScene
}

/** Whether the cached empty-graph scene was built from exactly this graph, paint, and images. */
function isSameEmptyGraph(scene: EmptyGraphScene, inputs: EmptyGraphInputs): boolean {
  return (
    scene.graph === inputs.graph && scene.paint === inputs.paint && scene.images === inputs.images
  )
}

/** Returns the cached empty-graph scene with its ground plane seated for the current appearance. */
function reuseEmptyScene(
  scene: EmptyGraphScene,
  appearance: TextureAppearance | undefined,
): FramedScene {
  const { gradeElevation } = scene.graph
  refreshGroundPlane(scene.framed.root, { gradeElevation, appearance })
  return scene.framed
}

// A graph with no floors draws only the site ground at grade, so its scene holds no floor
// group and needs no materials; the camera frames the empty box.
function frameEmptyGraph(graph: SceneGraph, options: FramedSceneOptions): FramedScene {
  const root = new THREE.Group()
  addGroundPlane(root, graph.gradeElevation, options.groundAppearance)
  markShadowCasters(root)
  const nearWallTargets = enrollNearWallTargets(root, graph)
  const bounds = sceneBounds(root)
  return {
    root,
    pose: frameSceneCamera(bounds),
    bounds,
    framingBounds: bounds,
    nearWallTargets,
    roomPolygons: [],
    buildingTopWorld: floorTopWorld(0, []),
  }
}

function buildEmptyGraphScene(
  inputs: EmptyGraphInputs,
  options: FramedSceneOptions,
): EmptyGraphScene {
  const { graph, paint, images } = inputs
  return { framed: frameEmptyGraph(graph, options), graph, paint, images }
}

/** Retires the held empty-graph scene, if any, and returns the empty slot that replaces it. */
export function dropEmptyScene(
  scene: EmptyGraphScene | undefined,
  retired: RetiredResources,
): undefined {
  if (scene !== undefined) retired.objects.add(scene.framed.root)
  return undefined
}

/** What the empty-graph scene is chosen from: the one held now, the inputs, and how to draw it. */
interface EmptySceneChoice {
  current: EmptyGraphScene | undefined
  inputs: EmptyGraphInputs
  appearance: TextureAppearance | undefined
  view: EdgeOverlayOptions
  retired: RetiredResources
}

/**
 * A graph with no floors has no floor id to key a build by, so its scene is kept by graph,
 * paint, and images. Keeps the held empty-graph scene when its inputs match; else retires it
 * and builds a new one.
 */
export function nextEmptyScene({
  current,
  inputs,
  appearance,
  view,
  retired,
}: EmptySceneChoice): EmptyGraphScene {
  if (current !== undefined) {
    if (isSameEmptyGraph(current, inputs)) {
      reuseEmptyScene(current, appearance)
      return current
    }
    dropEmptyScene(current, retired)
  }
  return buildEmptyGraphScene(inputs, { ...view, groundAppearance: appearance })
}

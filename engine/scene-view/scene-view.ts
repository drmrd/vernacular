import type * as THREE from 'three'

import type { Project, ScopedSceneGraph } from '../../core'
import type { TextureAppearance } from '../loaders/image-texture-loader'
import type { SurfaceImages } from '../materials/surface-image'
import { pickSceneAt, type ScenePick, type ScenePickAt } from '../scene/pick-scene'
import type { ElementBuilderRegistry } from './element-builder-registry'
import { createFramedSceneReconciler, type FramedSceneReconciler } from './framed-scene-reconciler'
import type { FramedScene } from './framed-scene'
import type { FurnitureModelLookup } from './furniture-element-builder'

export interface SceneViewInput {
  graph: ScopedSceneGraph
  paint?: Project['paint']
  images?: SurfaceImages
  models?: FurnitureModelLookup
  ground?: TextureAppearance
  edgeOverlay: boolean
  showRoof: boolean
}

export type SceneExtent = Omit<FramedScene, 'root'>

export interface SceneView {
  readonly root: THREE.Object3D
  readonly extent: SceneExtent
  update(input: SceneViewInput): void
  pick(request: Omit<ScenePickAt, 'root'>): ScenePick
}

// The images an update draws with when it passes none, shared so repeated updates keep one
// reference and reuse their builds.
const NO_IMAGES: SurfaceImages = {}

/** The reconciler of one edge overlay setting, which every build it caches baked in. */
interface OverlayReconciler {
  edgeOverlay: boolean
  reconciler: FramedSceneReconciler
}

/**
 * One view of the 3D scene: each update reconciles the graph through the registered builders,
 * reusing what still stands. A flip of the edge overlay starts a new reconciler, so every node is
 * built again with the new setting.
 */
export function createSceneView(options: { builders: ElementBuilderRegistry }): SceneView {
  let current: OverlayReconciler | undefined
  let scene: Pick<SceneView, 'root' | 'extent'> | undefined
  const shown = () => scene as Pick<SceneView, 'root' | 'extent'>
  return {
    get root() {
      return shown().root
    },
    get extent() {
      return shown().extent
    },
    update(input) {
      const { edgeOverlay } = input
      if (current?.edgeOverlay !== edgeOverlay) {
        current = {
          edgeOverlay,
          reconciler: createFramedSceneReconciler({ edgeOverlay }, options.builders),
        }
      }
      current.reconciler.setGroundAppearance(input.ground)
      current.reconciler.setSurfaceImages(input.images ?? NO_IMAGES)
      const { root, ...extent } = current.reconciler.reconcile(
        input.graph,
        input.paint,
        input.models,
      )
      scene = { root, extent }
    },
    pick(request) {
      return pickSceneAt({ ...request, root: shown().root })
    },
  }
}

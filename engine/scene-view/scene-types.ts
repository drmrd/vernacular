import type * as THREE from 'three'

import type { TextureAppearance } from '../loaders/image-texture-loader'
import type { EdgeOverlayOptions } from '../scene/edge-overlay'

/** Root group that owns one child group per scene-graph node. */
export type SceneRoot = THREE.Group

/** Edge overlay options plus the optional appearance the ground plane draws with. */
export type BuildSceneOptions = EdgeOverlayOptions & {
  groundAppearance?: TextureAppearance | undefined
}

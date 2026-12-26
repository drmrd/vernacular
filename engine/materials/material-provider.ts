import type * as THREE from 'three'

import type { GutterLiner, SurfaceRef, SurfaceTiling } from '../../core'

/** A nameable surface of the wall shell that later painting can key on by role. */
export type SurfaceRole =
  | 'interiorFace'
  | 'exteriorFace'
  | 'reveal'
  | 'top'
  | 'base'
  // The role for the underside of a floor slab, which takes no finish.
  | 'slabBase'
  | 'leaf'
  | 'glass'
  // The neutral role for the wall-junction fill's faces.
  | 'junction'
  // The neutral role for a furniture massing box.
  | 'furniture'
  // The role for a furniture massing box whose model failed to load.
  | 'furnitureFailed'
  // The role for a furniture massing box whose model is still loading.
  | 'furnitureLoading'
  // The neutral roles for a roof covering and its trim, and for masonry: chimneys, porch piers,
  // and masonry porch decks and flights.
  | 'roofing'
  | 'trim'
  | 'masonry'
  // The role for the stone sill and lintel of an opening, which take no finish.
  | 'stoneTrim'
  // The role for the top of such a stone where a roof lowers it to the height of the roofing.
  | 'stoneTopUnderRoof'
  // The neutral role for the wood deck and wood flights of a porch.
  | 'decking'
  // The neutral role for the stone deck and stone flights of a porch.
  | 'stone'
  // The neutral roles for the lining of a box gutter, one for each liner.
  | `gutterLining-${GutterLiner}`
  // The neutral roles for the floor of that lining, which carries the line of an open miter.
  | `gutterFloor-${GutterLiner}`

/** How a surface lays out its image. */
export interface SurfaceImagePlacement extends SurfaceTiling {
  /** World height of the floor datum that the surface's local heights start from. */
  floorElevation: number
}

/**
 * Supplies the material for each surface role. The MVP provider returns a single
 * neutral appearance per role; a future painting provider swaps in here without
 * changing the geometry builders.
 */
export interface MaterialProvider {
  material(role: SurfaceRole, ref?: SurfaceRef): THREE.Material
  /** How the surface's image is laid out; a placement exists for a surface that draws an image or a registered pattern. */
  placement?(role: SurfaceRole, ref?: SurfaceRef): SurfaceImagePlacement | undefined
}

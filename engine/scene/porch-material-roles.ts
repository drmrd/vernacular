import type { PorchMaterialId } from '../../core'
import type { SurfaceRole } from '../materials/material-provider'

/** The neutral role the top of a deck and a flight ask for, by material. */
export const PORCH_MATERIAL_ROLES: Readonly<Record<PorchMaterialId, SurfaceRole>> = {
  wood: 'decking',
  masonry: 'masonry',
}

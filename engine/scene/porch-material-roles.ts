import type { PorchMaterialId } from '../../core'
import type { SurfaceRole } from '../materials/material-provider'

/** The neutral role the top of a deck and a flight ask for, by material. */
export const PORCH_MATERIAL_ROLES: Readonly<Record<PorchMaterialId, SurfaceRole>> = {
  wood: 'decking',
  masonry: 'masonry',
  stone: 'stone',
}

/** The neutral role the base of a deck asks for, by material. */
export const PORCH_BASE_ROLES: Readonly<Record<PorchMaterialId, SurfaceRole>> = {
  wood: 'trim',
  masonry: 'masonry',
  stone: 'stone',
}

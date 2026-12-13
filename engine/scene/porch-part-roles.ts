import type { SurfaceRole } from '../materials/material-provider'

/** The parts of a porch whose material a later field chooses. */
export type PorchMaterialPart = 'deck' | 'steps'

/** The neutral role each of those parts asks the material provider for. */
export const PORCH_PART_ROLES: Readonly<Record<PorchMaterialPart, SurfaceRole>> = {
  deck: 'decking',
  steps: 'decking',
}

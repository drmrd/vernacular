import * as THREE from 'three'

import { builtinFinishes, getEntry, type SurfaceTreatment } from '../../core'
import type { SurfaceRole } from './material-provider'
import { SurfaceMaterialProvider, basePaintedParameters } from './surface-material-provider'

/**
 * A paint with no finish of its own (a tiled image whose image is not drawn, or a solid
 * that names a finish the registry does not define) renders like the matte finish:
 * ordinary wall paint, so it never inherits three.js's glossy specular default of 1.0.
 */
const FALLBACK_FINISH_ID = 'matte'

/**
 * The sheen lobe's roughness. 1 is the broadest lobe, closest to a diffuse haze and
 * least likely to read as a cloth highlight. It matches three.js's default, pinned here
 * so a three.js upgrade cannot silently change how a finish looks.
 */
const SHEEN_ROUGHNESS = 1

/**
 * A finish-aware paint material provider. It shares the surface-material dispatch and
 * cache with SurfaceMaterialProvider, but a paint additionally reads its finish
 * (roughness, sheen, specular) and emits a MeshPhysicalMaterial, so gloss and flat
 * paints no longer render at one default roughness. The sheen lobe takes the paint's
 * own color, because three.js leaves it black and a black sheen renders nothing. Only a
 * pattern keeps its standard material, and an unpainted surface keeps the neutral gray.
 */
export class PhysicalMaterialProvider extends SurfaceMaterialProvider {
  protected createPaintedMaterial(
    role: SurfaceRole,
    treatment: SurfaceTreatment,
  ): THREE.MeshStandardMaterial {
    if (treatment.kind !== 'pattern') {
      const base = basePaintedParameters(role, treatment)
      const finishId = finishIdOf(treatment)
      return new THREE.MeshPhysicalMaterial({
        ...base,
        ...finishParameters(finishId),
        sheenColor: base.color,
        sheenRoughness: SHEEN_ROUGHNESS,
      })
    }
    return this.standardPaintedMaterial(role, treatment)
  }
}

// A tiled image takes the physical path because its tint is drawn as matte paint while the image is not ready.
function finishIdOf(treatment: Exclude<SurfaceTreatment, { kind: 'pattern' }>): string {
  switch (treatment.kind) {
    case 'solid':
      return treatment.finishId
    case 'tiled-image':
      return FALLBACK_FINISH_ID
    default: {
      const unhandled: never = treatment
      return unhandled
    }
  }
}

/**
 * The physical roughness, sheen, and specular a finish contributes. The sheen amount
 * comes from here, while the sheen lobe's color is the paint color, set by the caller.
 * An unregistered finishId falls back to the matte finish, so every parameter comes from
 * one real registry entry rather than three.js's material defaults.
 */
function finishParameters(finishId: string): THREE.MeshPhysicalMaterialParameters {
  const finish =
    getEntry(builtinFinishes, finishId) ?? getEntry(builtinFinishes, FALLBACK_FINISH_ID)
  if (finish === undefined) {
    // Unreachable while matte stays a registered builtin finish. The empty set would
    // otherwise let three.js reapply the glossy defaults this fallback exists to avoid.
    return {}
  }
  return { roughness: finish.roughness, sheen: finish.sheen, specularIntensity: finish.specular }
}

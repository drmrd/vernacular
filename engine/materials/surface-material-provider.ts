import * as THREE from 'three'

import {
  builtinSurfacePatterns,
  colorFromHex,
  drawnMotif,
  getEntry,
  patternTiling,
  shownSurfaceKey,
  solidTreatment,
  surfaceTintHex,
  type PatternFinish,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../../core'
import { HeldMaterialCache } from './held-material-cache'
import { PatternTextureCache } from './pattern-texture'
import type { MaterialProvider, SurfaceImagePlacement, SurfaceRole } from './material-provider'
import type { SurfaceImage, SurfaceImages } from './surface-image'
import { roleMaterialParameters } from './role-appearance'

/** The slab base is part of the floor's surface, but the finish of a floor covers only the top. */
const UNFINISHED_ROLE: SurfaceRole = 'slabBase'

export interface SurfaceMaterialOptions {
  paint?: Record<string, SurfaceTreatment>
  images?: SurfaceImages
  floorElevation?: number | undefined
}

/** A surface with an image draws it over a white base with the ordinary matte paint finish. */
const IMAGE_BASE_TREATMENT = solidTreatment(colorFromHex('#ffffff'), 'matte')

function registeredPattern(treatment: PatternFinish) {
  return getEntry(builtinSurfacePatterns, treatment.patternId)
}

/**
 * The roles of one surface share a material only when their depth bias is the same. The floor of a
 * gutter lining is pushed behind the line drawn in its plane, and its sides are not.
 */
function surfaceMaterialKey(role: SurfaceRole, key: string): string {
  const { polygonOffsetFactor = 0, polygonOffsetUnits = 0 } = roleMaterialParameters(role)
  return `${key}|${polygonOffsetFactor}|${polygonOffsetUnits}`
}

/**
 * The shared surface-material machinery for the paint providers. It resolves a surface's
 * SurfaceRef to the treatment it shows (a room with no finish of its own shows that of its story,
 * see `shownSurfaceKey`) and uses that as the albedo; an unpainted or reference-less surface keeps
 * the neutral gray. The color temperature lives in the light (ADR-0065), so a painted surface is
 * shown under the illuminant rather than tinted twice. A surface whose image is ready draws that
 * image, which wins over its paint; otherwise paint applies, then the neutral gray. Imaged and
 * painted materials are cached by the key of the entry shown and the depth bias, and neutral ones
 * by role; the subclass supplies each painted material's construction. A registered pattern surface
 * is placed at the repeat cell of the motif it draws (`patternTiling` of `drawnMotif` at the
 * treatment's `scale`), with rotation 0.
 */
export abstract class SurfaceMaterialProvider implements MaterialProvider {
  private readonly paint: Record<string, SurfaceTreatment>
  private readonly images: SurfaceImages
  private readonly floorElevation: number
  private readonly neutralByRole = new HeldMaterialCache<SurfaceRole>()
  // Keyed by surfaceMaterialKey. The first role's build serves every role of one surface with the
  // same depth bias (a gutter lining has one for each liner), so those roles may differ only in name
  // and color: they have to agree in sides and blending.
  private readonly surfaceByKey = new HeldMaterialCache<string>()
  private readonly patternTextures = new PatternTextureCache()

  constructor(options: SurfaceMaterialOptions) {
    this.paint = options.paint ?? {}
    this.images = options.images ?? {}
    this.floorElevation = options.floorElevation ?? 0
  }

  material(role: SurfaceRole, ref?: SurfaceRef): THREE.Material {
    if (ref !== undefined && role !== UNFINISHED_ROLE) {
      const key = shownSurfaceKey(this.paint, ref)
      const image = this.images[key]
      if (image !== undefined) {
        return this.imageMaterial(role, key, image)
      }
      const treatment = this.paint[key]
      if (treatment !== undefined) {
        return this.paintedMaterial(role, key, treatment)
      }
    }
    return this.neutralMaterial(role)
  }

  /** The role is unused: the placement follows from the surface alone. */
  placement(_role: SurfaceRole, ref?: SurfaceRef): SurfaceImagePlacement | undefined {
    if (ref === undefined) return undefined
    const key = shownSurfaceKey(this.paint, ref)
    const image = this.images[key]
    if (image !== undefined) {
      return {
        tileSize: { ...image.appearance.tileSize },
        rotationDeg: image.rotationDeg,
        floorElevation: this.floorElevation,
      }
    }
    const treatment = this.paint[key]
    if (treatment?.kind !== 'pattern') return undefined
    const pattern = registeredPattern(treatment)
    if (pattern === undefined) return undefined
    return {
      tileSize: patternTiling(drawnMotif(pattern, treatment), treatment.scale),
      rotationDeg: 0,
      floorElevation: this.floorElevation,
    }
  }

  private imageMaterial(role: SurfaceRole, key: string, image: SurfaceImage): THREE.Material {
    return this.surfaceByKey.get(surfaceMaterialKey(role, key), () => {
      const material = this.createPaintedMaterial(role, IMAGE_BASE_TREATMENT)
      material.map = image.appearance.texture
      return material
    })
  }

  private paintedMaterial(
    role: SurfaceRole,
    key: string,
    treatment: SurfaceTreatment,
  ): THREE.Material {
    return this.surfaceByKey.get(surfaceMaterialKey(role, key), () =>
      this.createPaintedMaterial(role, treatment),
    )
  }

  private neutralMaterial(role: SurfaceRole): THREE.Material {
    return this.neutralByRole.get(
      role,
      () => new THREE.MeshStandardMaterial(roleMaterialParameters(role)),
    )
  }

  /** The materials the provider created and holds until dispose() frees them. */
  heldMaterials(): THREE.Material[] {
    return [...this.neutralByRole.heldMaterials(), ...this.surfaceByKey.heldMaterials()]
  }

  /** The pattern textures the provider drew and holds until dispose() frees them. */
  heldTextures(): THREE.Texture[] {
    return this.patternTextures.heldTextures()
  }

  /**
   * Frees every cached material and pattern texture and empties the caches. The provider owns
   * these, so a scene tree walk never frees them. Safe to call twice: the second call finds
   * nothing.
   */
  dispose(): void {
    this.neutralByRole.dispose()
    this.surfaceByKey.dispose()
    this.patternTextures.dispose()
  }

  /**
   * A painted surface rendered as a standard material: the treatment tint plus any
   * pattern fields. Both a plain paint and a physical provider's non-solid treatment
   * resolve to this, so the standard-material construction lives in one place.
   */
  protected standardPaintedMaterial(
    role: SurfaceRole,
    treatment: SurfaceTreatment,
  ): THREE.MeshStandardMaterial {
    return new THREE.MeshStandardMaterial({
      ...basePaintedParameters(role, treatment),
      ...patternParameters(treatment, this.patternTextures),
    })
  }

  /** Build the material for a painted surface; the base caches the result. */
  protected abstract createPaintedMaterial(
    role: SurfaceRole,
    treatment: SurfaceTreatment,
  ): THREE.MeshStandardMaterial
}

/**
 * The parameters every painted surface shares: the role's appearance (the sides that show,
 * the depth bias, the blending) with the treatment tint as the albedo and the role name.
 * The finish- or pattern-specific fields spread on top.
 * Shared with PhysicalMaterialProvider so both paths resolve the albedo the same way.
 */
export function basePaintedParameters(
  role: SurfaceRole,
  treatment: SurfaceTreatment,
): Omit<THREE.MeshStandardMaterialParameters, 'color'> & { color: THREE.Color } {
  return {
    ...roleMaterialParameters(role),
    color: new THREE.Color(surfaceTintHex(treatment)),
    name: role,
  }
}

/**
 * The extra material parameters a `pattern` treatment contributes. A pattern found in
 * the surface-pattern registry draws its motif as a texture over a white base, since the
 * texture carries the colors, with the registry roughness; an unknown id keeps the flat
 * tint. The pattern id is userData so the rendered material stays traceable to its
 * finish. A solid treatment contributes nothing, so its material keeps the prior appearance.
 */
export function patternParameters(
  treatment: SurfaceTreatment,
  textures: PatternTextureCache,
): THREE.MeshStandardMaterialParameters {
  if (treatment.kind !== 'pattern') {
    return {}
  }
  const pattern = registeredPattern(treatment)
  const userData = { patternId: treatment.patternId }
  if (pattern === undefined) {
    return { userData }
  }
  if (treatment.colors.length === 0) {
    return { roughness: pattern.roughness, userData }
  }
  return {
    color: new THREE.Color('#ffffff'),
    map: textures.get(pattern.id, drawnMotif(pattern, treatment), treatment.colors),
    roughness: pattern.roughness,
    userData,
  }
}

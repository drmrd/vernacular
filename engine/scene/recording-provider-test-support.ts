import * as THREE from 'three'

import { surfaceKey, type SurfaceRef } from '../../core'
import type {
  MaterialProvider,
  SurfaceImagePlacement,
  SurfaceRole,
} from '../materials/material-provider'

const FLOOR_ELEVATION = 3000
const TILE_BY_ROLE: Partial<Record<SurfaceRole, number>> = {
  exteriorFace: 500,
  interiorFace: 600,
  trim: 700,
}

/** The name `RecordingProvider` gives the material it hands out for a role and surface. */
export const materialNameOf = (role: SurfaceRole, ref?: SurfaceRef): string =>
  `${role}|${ref === undefined ? '' : surfaceKey(ref)}`

/** Names each material by the role and surface it was asked for, and lays a tile that differs by role. */
export class RecordingProvider implements MaterialProvider {
  private readonly materials = new Map<string, THREE.Material>()

  /** `placementOf` replaces the tile laid for a role and surface; the default lays one tile per role. */
  constructor(
    private readonly placementOf?: (
      role: SurfaceRole,
      ref?: SurfaceRef,
    ) => SurfaceImagePlacement | undefined,
  ) {}

  material(role: SurfaceRole, ref?: SurfaceRef): THREE.Material {
    const name = materialNameOf(role, ref)
    const known = this.materials.get(name)
    if (known !== undefined) return known
    const created = new THREE.MeshBasicMaterial({ name })
    this.materials.set(name, created)
    return created
  }

  placement(role: SurfaceRole, ref?: SurfaceRef): SurfaceImagePlacement | undefined {
    if (this.placementOf !== undefined) return this.placementOf(role, ref)
    const tile = TILE_BY_ROLE[role]
    if (tile === undefined) return undefined
    return {
      tileSize: { width: tile, height: tile / 2 },
      rotationDeg: 0,
      floorElevation: FLOOR_ELEVATION,
    }
  }
}

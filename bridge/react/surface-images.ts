import {
  formatAssetReference,
  parseAssetReference,
  type AssetReference,
  type SurfaceTreatment,
} from '../../core'
import type { SurfaceImage, SurfaceImages } from '../../engine'
import type { TextureState } from './texture-cache'

export interface SurfaceImageAssignment {
  texture: AssetReference
  rotationDeg: number
}

export type SurfaceImageAssignments = Readonly<Record<string, SurfaceImageAssignment>>

export type SurfaceTextureStatus = 'none' | 'loading' | 'ready' | 'failed'

type StateOf = (reference: AssetReference) => TextureState

/** One assignment per tiled-image treatment in the document's paint. */
export function paintAssignments(paint: Record<string, SurfaceTreatment>): SurfaceImageAssignments {
  const assignments: Record<string, SurfaceImageAssignment> = {}
  for (const [surfaceKey, treatment] of Object.entries(paint)) {
    if (treatment.kind === 'tiled-image') {
      assignments[surfaceKey] = { texture: treatment.texture, rotationDeg: treatment.rotation }
    }
  }
  return assignments
}

/** A stable string naming the distinct textures the assignments use, independent of order. */
export function distinctTextureKey(assignments: SurfaceImageAssignments): string {
  const keys = Object.values(assignments).map(({ texture }) => formatAssetReference(texture))
  return JSON.stringify([...new Set(keys)].sort())
}

export function texturesOfKey(key: string): AssetReference[] {
  return (JSON.parse(key) as string[]).map(parseAssetReference)
}

/** The ready subset, as the engine takes it. */
export function readySurfaceImages(
  assignments: SurfaceImageAssignments,
  stateOf: StateOf,
): SurfaceImages {
  const images: Record<string, SurfaceImage> = {}
  for (const [surfaceKey, { texture, rotationDeg }] of Object.entries(assignments)) {
    const { status, appearance } = stateOf(texture)
    if (status === 'ready' && appearance) images[surfaceKey] = { appearance, rotationDeg }
  }
  return images
}

/** 'none' with no assignment; else 'loading' while any loads; else 'failed' if any failed; else 'ready'. */
export function surfaceTextureStatus(
  assignments: SurfaceImageAssignments,
  stateOf: StateOf,
): SurfaceTextureStatus {
  const statuses = Object.values(assignments).map(({ texture }) => stateOf(texture).status)
  if (statuses.length === 0) return 'none'
  if (statuses.includes('loading')) return 'loading'
  if (statuses.includes('failed')) return 'failed'
  return 'ready'
}

export function sameSurfaceImages(a: SurfaceImages, b: SurfaceImages): boolean {
  const keys = Object.keys(a)
  return (
    keys.length === Object.keys(b).length &&
    keys.every(
      (key) =>
        b[key] !== undefined &&
        a[key]?.appearance === b[key].appearance &&
        a[key]?.rotationDeg === b[key].rotationDeg,
    )
  )
}

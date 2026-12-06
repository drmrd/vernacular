import { SURFACE_KEY_SEPARATOR, type SurfaceRef } from '../model/paint'

type RoofSurfaceKind = Extract<SurfaceRef, { roofId: string }>['kind']

const ROOF_KEY_KINDS: readonly string[] = [
  'roof-plane',
  'gable-wall',
  'roof-trim',
] satisfies RoofSurfaceKind[]

/** Whether a paint key belongs to a surface of this roof. `surfaceKey` encodes the format. */
export function isRoofPaintKey(key: string, roofId: string): boolean {
  const [kind, keyRoofId] = key.split(SURFACE_KEY_SEPARATOR)
  return ROOF_KEY_KINDS.includes(kind ?? '') && keyRoofId === roofId
}

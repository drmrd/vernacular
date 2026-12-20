/* eslint-disable @typescript-eslint/naming-convention -- the keys are surface kinds, which are data. */
import { paintKeyOwnedBy, type SurfaceRef } from '../model/paint'

type RoofSurfaceRef = Extract<SurfaceRef, { roofId: string }>

const ROOF_KEY_KINDS: ReadonlySet<string> = new Set(
  Object.keys({
    'roof-plane': true,
    'roof-deck': true,
    'gable-wall': true,
    'roof-trim': true,
  } satisfies Record<RoofSurfaceRef['kind'], true>),
)

/** Whether a paint key belongs to a surface of this roof. `surfaceKey` encodes the format. */
export function isRoofPaintKey(key: string, roofId: string): boolean {
  return paintKeyOwnedBy(key, ROOF_KEY_KINDS, roofId)
}

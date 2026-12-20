import type { SurfaceRef } from '../model/paint'

/**
 * Every plane of a roof, the deck included, falls back to the whole roof, the roof-plane ref with no
 * edge; every other ref is already whole.
 */
export function wholeSurfaceOf(ref: SurfaceRef): SurfaceRef {
  return ref.kind === 'roof-plane' || ref.kind === 'roof-deck'
    ? { kind: 'roof-plane', roofId: ref.roofId }
    : ref
}

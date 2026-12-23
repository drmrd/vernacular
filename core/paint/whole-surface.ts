import type { SurfaceRef } from '../model/paint'

/**
 * Every plane of a roof, the deck included, and the lining of its gutters belong to the whole roof,
 * the roof-plane ref with no edge; every other ref is already whole.
 */
export function wholeSurfaceOf(ref: SurfaceRef): SurfaceRef {
  return ref.kind === 'roof-plane' || ref.kind === 'roof-deck' || ref.kind === 'roof-gutter'
    ? { kind: 'roof-plane', roofId: ref.roofId }
    : ref
}

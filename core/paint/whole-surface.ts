import type { SurfaceRef } from '../model/paint'

/**
 * Every plane of a roof, the deck included, and the lining of its gutters belong to the whole roof,
 * the roof-plane ref with no edge. A flight belongs to the whole of the steps of its porch. Every
 * other ref is already whole.
 */
export function wholeSurfaceOf(ref: SurfaceRef): SurfaceRef {
  if (ref.kind === 'porch-part' && ref.stepsId !== undefined) {
    return { kind: ref.kind, porchId: ref.porchId, part: ref.part }
  }
  return ref.kind === 'roof-plane' || ref.kind === 'roof-deck' || ref.kind === 'roof-gutter'
    ? { kind: 'roof-plane', roofId: ref.roofId }
    : ref
}

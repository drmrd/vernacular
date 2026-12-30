import type { SurfaceRef } from '../model/paint'

/**
 * Every plane of a roof, the deck included, and the lining of its gutters belong to the whole roof,
 * the roof-plane ref with no edge. The planes, the deck, and the gutter lining of a porch roof belong
 * to the whole porch roof in the same way. A flight belongs to the whole of the steps of its porch.
 * Every other ref is already whole.
 */
export function wholeSurfaceOf(ref: SurfaceRef): SurfaceRef {
  switch (ref.kind) {
    case 'roof-plane':
    case 'roof-deck':
    case 'roof-gutter':
      return { kind: 'roof-plane', roofId: ref.roofId }
    case 'porch-roof':
    case 'porch-roof-deck':
    case 'porch-gutter':
      return { kind: 'porch-roof', porchId: ref.porchId }
    case 'porch-part':
      return { kind: ref.kind, porchId: ref.porchId, part: ref.part }
    default:
      return ref
  }
}

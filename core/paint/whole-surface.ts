import type { SurfaceRef } from '../model/paint'

/** The edge-less roof-plane ref is the whole roof; every other ref is already whole. */
export function wholeSurfaceOf(ref: SurfaceRef): SurfaceRef {
  return ref.kind === 'roof-plane' ? { kind: 'roof-plane', roofId: ref.roofId } : ref
}

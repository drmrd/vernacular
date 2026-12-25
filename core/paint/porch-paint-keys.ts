/* eslint-disable @typescript-eslint/naming-convention -- the keys are surface kinds, which are data. */
import { paintKeyOwnedBy, type PorchSurfaceRef } from '../model/paint'

const PORCH_KEY_KINDS: ReadonlySet<string> = new Set(
  Object.keys({
    'porch-floor': true,
    'porch-ceiling': true,
    'porch-roof': true,
    'porch-roof-deck': true,
    'porch-gutter': true,
    'porch-part': true,
  } satisfies Record<PorchSurfaceRef['kind'], true>),
)

/** Whether a paint key belongs to a surface of this porch. `surfaceKey` encodes the format. */
export function isPorchPaintKey(key: string, porchId: string): boolean {
  return paintKeyOwnedBy(key, PORCH_KEY_KINDS, porchId)
}

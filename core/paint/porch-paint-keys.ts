import { SURFACE_KEY_SEPARATOR, type SurfaceRef } from '../model/paint'

type PorchSurfaceKind = Extract<SurfaceRef, { porchId: string }>['kind']

const PORCH_KEY_KINDS: readonly string[] = [
  'porch-floor',
  'porch-ceiling',
  'porch-roof',
  'porch-part',
] satisfies PorchSurfaceKind[]

/** Whether a paint key belongs to a surface of this porch. `surfaceKey` encodes the format. */
export function isPorchPaintKey(key: string, porchId: string): boolean {
  const [kind, keyPorchId] = key.split(SURFACE_KEY_SEPARATOR)
  return PORCH_KEY_KINDS.includes(kind ?? '') && keyPorchId === porchId
}

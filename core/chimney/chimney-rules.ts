import { requireRule } from '../model/require-rule'
import type { Chimney, Floor } from '../model/types'

export function assertValidChimney(chimney: Chimney, floors: readonly Floor[]): void {
  if (!floors.some((floor) => floor.id === chimney.baseFloorId)) {
    throw new Error(`Chimney base floor not found: ${chimney.baseFloorId}`)
  }
  const measures = [
    chimney.width,
    chimney.depth,
    chimney.heightAboveRoof,
    chimney.position.x,
    chimney.position.y,
    chimney.rotation,
  ]
  if (!measures.every(Number.isFinite)) {
    throw new Error('Chimney measures must be finite numbers')
  }
  requireRule(
    chimney.width > 0 && chimney.depth > 0,
    'chimney/footprint-measure',
    'Chimney width and depth must be greater than zero',
  )
  requireRule(
    chimney.heightAboveRoof >= 0,
    'chimney/height-above-roof',
    'Chimney height above the roof must not be negative',
  )
}

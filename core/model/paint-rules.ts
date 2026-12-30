import { isReadableHex } from '../color/hex'
import type { SurfaceTreatment } from './paint'
import { requireRule } from './require-rule'

/**
 * Requires that every color of a finish can be read (ADR-0330). Only the project check asks it: no
 * command refuses a color by it.
 */
export function requireReadableColors(treatment: SurfaceTreatment): void {
  requireRule(
    colorsOf(treatment).every(({ srgbHex }) => isReadableHex(srgbHex)),
    'paint/readable-color',
    'The finish has a color that cannot be read',
  )
}

function colorsOf(treatment: SurfaceTreatment) {
  switch (treatment.kind) {
    case 'solid':
      return [treatment.color]
    case 'pattern':
      return treatment.colors
    case 'tiled-image':
      return [treatment.tint]
  }
}

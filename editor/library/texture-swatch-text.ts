import { formatAdaptiveLength, type UnitPreferences } from '../../core'

export function tileSizeLabel(
  tileSize: { width: number; height: number },
  units: UnitPreferences,
): string {
  return `${formatAdaptiveLength(tileSize.width, units)} × ${formatAdaptiveLength(tileSize.height, units)}`
}

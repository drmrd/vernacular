import { MM_PER_METER, formatAdaptiveLength, type UnitPreferences } from '../../core'
import { imperialStepAtMost } from './nice-imperial-lengths'
import { nice125AtMost } from './nice-numbers'

/** A scale-bar segment: its on-screen width and the formatted distance it spans. */
export interface ScaleBarSegment {
  lengthPx: number
  label: string
}

/**
 * The scale-bar segment for the current zoom: the largest round distance in the project's display
 * unit whose on-screen width does not exceed `targetPx`, paired with its formatted label. Metric
 * steps by 1, 2, or 5 times a power of ten in meters; imperial takes the imperial steps. `scale` is
 * the viewport's pixels-per-millimeter.
 */
export function scaleBar(
  scale: number,
  preferences: UnitPreferences,
  targetPx: number,
): ScaleBarSegment {
  const targetMm = targetPx / scale
  const distanceMm =
    preferences.system === 'imperial'
      ? imperialStepAtMost(targetMm)
      : nice125AtMost(targetMm / MM_PER_METER) * MM_PER_METER
  return { lengthPx: distanceMm * scale, label: formatAdaptiveLength(distanceMm, preferences) }
}

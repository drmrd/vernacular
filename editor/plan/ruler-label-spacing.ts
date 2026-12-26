import type { UnitPreferences } from '../../core'
import { imperialStepAtLeast } from './nice-imperial-lengths'
import { nice125AtLeast } from './nice-numbers'

export const RULER_MIN_LABEL_GAP_PX = 60

/**
 * Spacing in millimeters between labeled ruler ticks, snapped to a nice step of
 * the active unit and at least `RULER_MIN_LABEL_GAP_PX` wide on
 * screen.
 *
 * The labeled spacing snaps to unit-nice intervals so the values a reader sees
 * are round in their own unit: imperial labels land on whole inches or whole feet
 * (3 in, 20 ft) rather than on metric-grid multiples that would read as odd foot fractions.
 * This deliberately differs from `gridSpacingMm`, which always snaps to a metric
 * 1-2-5 decade of millimeters regardless of the active unit.
 *
 * @param scale viewport zoom in pixels per millimeter (px/mm)
 */
export function rulerLabelSpacingMm(
  preferences: UnitPreferences,
  scale: number /* px/mm */,
): number {
  const minWorldMm = RULER_MIN_LABEL_GAP_PX / scale
  if (preferences.system === 'metric') {
    return nice125AtLeast(minWorldMm)
  }
  return imperialStepAtLeast(minWorldMm)
}

import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { formatLength, type FormatLengthOptions } from './format-length'
import { inchesToMillimeters, MM_PER_CENTIMETER, type Millimeters } from './length-units'
import type { UnitPreferences } from './preferences'

// At or above one meter, read in meters; at or above ten centimeters, read in
// centimeters; below that, read in whole millimeters. The choice is made on the
// magnitude so negatives pick the same form as their positive counterpart.
const METERS_THRESHOLD_MM = 1000
const CENTIMETERS_THRESHOLD_MM = 100

function metricFormatOptions(magnitudeMm: number): FormatLengthOptions {
  if (magnitudeMm >= METERS_THRESHOLD_MM) {
    return { system: 'metric', form: 'meters', precision: { kind: 'decimal-places', places: 2 } }
  }
  if (magnitudeMm >= CENTIMETERS_THRESHOLD_MM) {
    return {
      system: 'metric',
      form: 'centimeters',
      precision: { kind: 'decimal-places', places: 1 },
    }
  }
  return { system: 'metric', form: 'millimeters', precision: { kind: 'decimal-places', places: 0 } }
}

/**
 * Formats a length for display, choosing the metric form (meters, centimeters, or
 * millimeters) by magnitude with category-appropriate precision. Imperial delegates to
 * feet-and-inches using the preferences' imperial precision.
 */
export function formatAdaptiveLength(mm: Millimeters, preferences: UnitPreferences): string {
  if (preferences.system === 'imperial') {
    return formatLength(mm, {
      system: 'imperial',
      form: 'feet-and-inches',
      precision: preferences.imperialLengthPrecision,
    })
  }
  return formatLength(mm, metricFormatOptions(Math.abs(mm)))
}

const DECIMAL_BASE = 10

/** The smallest difference between two readings of `formatAdaptiveLength` at this length. */
function readingStepMm(mm: Millimeters, preferences: UnitPreferences): Millimeters {
  if (preferences.system === 'metric') return mm >= METERS_THRESHOLD_MM ? MM_PER_CENTIMETER : 1
  const precision = preferences.imperialLengthPrecision
  const partsOfAnInch =
    precision.kind === 'fraction' ? precision.denominator : DECIMAL_BASE ** precision.places
  return inchesToMillimeters(1 / partsOfAnInch)
}

/**
 * Formats the greatest length that something may have. It reads as `formatAdaptiveLength` does, but
 * rounds down, so the length that it names is never past the limit.
 */
export function formatLengthLimit(limitMm: Millimeters, preferences: UnitPreferences): string {
  const step = readingStepMm(limitMm, preferences)
  const wholeSteps = Math.floor((limitMm + LENGTH_TOLERANCE_MM) / step)
  return formatAdaptiveLength(wholeSteps * step, preferences)
}

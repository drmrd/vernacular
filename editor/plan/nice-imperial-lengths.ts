import { MM_PER_FOOT, inchesToMillimeters, type Millimeters } from '../../core'
import { nice125AtLeast, nice125AtMost } from './nice-numbers'

// The steps below one foot, in inches, ascending. Each reads exactly in feet and
// inches at an eighth-inch precision.
const SMALLEST_STEP_IN = 0.125
/* eslint-disable no-magic-numbers -- the list is the named set of steps. */
const STEPS_BELOW_ONE_FOOT_IN = [SMALLEST_STEP_IN, 1 / 4, 1 / 2, 1, 2, 3, 6]
/* eslint-enable no-magic-numbers */
const STEPS_BELOW_ONE_FOOT_MM = STEPS_BELOW_ONE_FOOT_IN.map(inchesToMillimeters)

/** Smallest imperial step at or above `min`: an inch step, else 1, 2, or 5 x 10^n feet. */
export function imperialStepAtLeast(min: Millimeters): Millimeters {
  return (
    STEPS_BELOW_ONE_FOOT_MM.find((step) => step >= min) ??
    nice125AtLeast(min / MM_PER_FOOT) * MM_PER_FOOT
  )
}

/** Largest imperial step not exceeding `max`, and never less than the smallest inch step. */
export function imperialStepAtMost(max: Millimeters): Millimeters {
  if (max >= MM_PER_FOOT) {
    return nice125AtMost(max / MM_PER_FOOT) * MM_PER_FOOT
  }
  const fitting = STEPS_BELOW_ONE_FOOT_MM.filter((step) => step <= max)
  return Math.max(inchesToMillimeters(SMALLEST_STEP_IN), ...fitting)
}

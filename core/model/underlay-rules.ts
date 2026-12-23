import { isUnderlayScale } from '../geometry/calibration'
import { checkNumber, requireRule } from './require-rule'

/** The opacity of an underlay runs from one that does not show to one that hides what is under it. */
export const UNDERLAY_OPACITY_RANGE = { min: 0, max: 1 } as const

/** Requires an opacity that a slider over the range can set. */
export function checkUnderlayOpacity(opacity: number): void {
  const { min, max } = UNDERLAY_OPACITY_RANGE
  checkNumber(opacity, (value) => value >= min && value <= max, {
    rule: 'underlay/opacity',
    message: 'The opacity of an underlay must be between 0 and 100 percent',
  })
}

export function requireUnderlayScale(millimetersPerPixel: number): void {
  requireRule(
    isUnderlayScale(millimetersPerPixel),
    'underlay/calibration',
    'The scale of an underlay must be a number above 0',
  )
}

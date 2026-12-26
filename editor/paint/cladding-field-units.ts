import type { AssumedUnit, UnitSystem } from '../../core'

/** Inches and millimeters: a joint or an exposure cannot be read in feet or meters. */
export const CLADDING_FIELD_UNITS: Record<UnitSystem, AssumedUnit> = {
  metric: 'mm',
  imperial: 'in',
}

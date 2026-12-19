import type { AssumedUnit, UnitSystem } from '../../core'

// The unit a bare number is read as until the user picks another.
export const DEFAULT_ENTRY_UNIT: Record<UnitSystem, AssumedUnit> = {
  metric: 'm',
  imperial: 'ft',
}

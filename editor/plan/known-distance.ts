import {
  assertPositiveLength,
  formatEntryMagnitude,
  parseLength,
  type AssumedUnit,
  type UnitSystem,
} from '../../core'
import { humanMessage } from '../design-system'
import { DEFAULT_ENTRY_UNIT } from './default-entry-unit'
import { ENTRY_UNITS, UNREADABLE_ENTRY_MESSAGE } from './use-length-entry'

/** The entry of the known distance as the field shows it, which can be one that cannot be read. */
export interface KnownDistance {
  readonly text: string
  /** The unit that the user picked. Absent, or of the other unit system, gives the default of the project. */
  readonly pickedUnit?: AssumedUnit
  /**
   * The exact length behind a text that a change of unit rounded. It counts only while `pickedUnit`
   * is of the current unit system.
   */
  readonly exactMm?: number
}

export const NO_KNOWN_DISTANCE: KnownDistance = { text: '' }

export type KnownDistanceReading =
  | { readonly status: 'blank' }
  | { readonly status: 'read'; readonly mm: number }
  | { readonly status: 'refused'; readonly sentence: string }

function currentPickedUnit(
  { pickedUnit }: KnownDistance,
  system: UnitSystem,
): AssumedUnit | undefined {
  return ENTRY_UNITS[system].find((unit) => unit === pickedUnit)
}

export function entryUnitOf(distance: KnownDistance, system: UnitSystem): AssumedUnit {
  return currentPickedUnit(distance, system) ?? DEFAULT_ENTRY_UNIT[system]
}

/** The length that the entry stands for, or undefined for a text that cannot be read. */
function lengthOf(distance: KnownDistance, system: UnitSystem): number | undefined {
  const exactMm = currentPickedUnit(distance, system) && distance.exactMm
  if (exactMm !== undefined) return exactMm
  try {
    return parseLength(distance.text, { assumeUnit: entryUnitOf(distance, system) })
  } catch {
    return undefined
  }
}

export function readKnownDistance(
  distance: KnownDistance,
  system: UnitSystem,
): KnownDistanceReading {
  if (distance.text.trim() === '') return { status: 'blank' }
  const mm = lengthOf(distance, system)
  if (mm === undefined) return { status: 'refused', sentence: UNREADABLE_ENTRY_MESSAGE }
  try {
    assertPositiveLength(mm, 'Known distance')
  } catch (error) {
    return { status: 'refused', sentence: humanMessage(error) }
  }
  return { status: 'read', mm }
}

/** The same length written in another unit. A text that cannot be read stays as it is. */
export function inUnit(
  distance: KnownDistance,
  system: UnitSystem,
  unit: AssumedUnit,
): KnownDistance {
  const mm = lengthOf(distance, system)
  if (mm === undefined) return { text: distance.text, pickedUnit: unit }
  return { text: formatEntryMagnitude(mm, unit), pickedUnit: unit, exactMm: mm }
}

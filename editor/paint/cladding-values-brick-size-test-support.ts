import { screen } from '@testing-library/react'
import {
  DEFAULT_METRIC_PREFERENCES,
  builtinBrickSizes,
  builtinCladdingPatterns,
  getEntry,
  inBrickSize,
  surfaceKey,
  treatmentForPattern,
  type PatternFinish,
  type SurfaceTreatment,
  type UnitPreferences,
} from '../../core'
import { typingUser } from '../plan/live-field-test-support'
import { DISTINCT_COLORS, LEFT } from './cladding-values-fixtures-test-support'
import { renderCladdingValues } from './cladding-values-test-support'

/** The treatment that the picker stores at the first pick of a cladding. */
export function firstPickOf(patternId: string): PatternFinish {
  return treatmentForPattern(getEntry(builtinCladdingPatterns, patternId)!) as PatternFinish
}

/** A bond as the picker first stores it, in the modular brick, in two colors of its own. */
export function bondOf(patternId: string): PatternFinish {
  const colors = [DISTINCT_COLORS[0]!.color, DISTINCT_COLORS[1]!.color]
  return { ...firstPickOf(patternId), colors }
}

export const inSize = (bond: PatternFinish, sizeId: string): PatternFinish =>
  inBrickSize(bond, getEntry(builtinBrickSizes, sizeId)!)

export const FLEMISH = bondOf('brick-flemish-bond')

/** The brick of BIA Technical Note 10, Table 1: modular. */
export const MODULAR_BRICK = { length: 193.7, width: 92.1, joint: 9.5 }

export const BRICK_FIELDS = ['Brick length', 'Course height', 'Joint width']

export function renderBond(
  treatment: SurfaceTreatment,
  preferences: UnitPreferences = DEFAULT_METRIC_PREFERENCES,
) {
  return renderCladdingValues({ paint: { [surfaceKey(LEFT)]: treatment }, preferences })
}

export const sizeList = () =>
  screen.getByRole<HTMLSelectElement>('combobox', { name: 'Brick size' })

export const field = (name: string) => screen.getByRole<HTMLInputElement>('textbox', { name })

export async function chooseSize(name: string): Promise<void> {
  await typingUser().selectOptions(sizeList(), name)
}

export async function leaveField(): Promise<void> {
  await typingUser().click(screen.getByRole('button', { name: 'Elsewhere' }))
}

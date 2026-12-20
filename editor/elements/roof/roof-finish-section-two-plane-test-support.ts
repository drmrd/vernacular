import { createElement } from 'react'
import { render, screen, within } from '@testing-library/react'
import { vi } from 'vitest'
import {
  SurfaceSelectionProvider,
  createSurfaceSelectionStore,
  type SurfaceSelectionStore,
} from '../../../bridge'
import {
  builtinRoofingPatterns,
  getEntry,
  motifUnitSize,
  patternTreatment,
  surfaceKey,
  type Roof,
  type SurfaceRef,
  type SurfaceTreatment,
  type ProjectCommand,
} from '../../../core'
import { RoofFinishSection } from './roof-finish-section'

function roofingTreatment(patternId: string): SurfaceTreatment {
  const entry = getEntry(builtinRoofingPatterns, patternId)
  if (entry === undefined) throw new Error(`${patternId} is missing from the roofing registry`)
  return patternTreatment(patternId, motifUnitSize(entry.motif), entry.colors)
}

export const SHINGLES = roofingTreatment('wood-shingles')
export const SLATE = roofingTreatment('slate')
export const METAL = roofingTreatment('standing-seam-metal')

/** Answers only for the exact surfaces given, like the project paint lookup: no fallback. */
export function exactTreatments(
  entries: [SurfaceRef, SurfaceTreatment][],
): (ref: SurfaceRef) => SurfaceTreatment | undefined {
  return (ref) => entries.find(([entry]) => surfaceKey(entry) === surfaceKey(ref))?.[1]
}

interface SectionOptions {
  store?: SurfaceSelectionStore
  dispatch?: (command: ProjectCommand) => void
  treatmentFor?: (ref: SurfaceRef) => SurfaceTreatment | undefined
}

export function renderSection(
  roof: Roof,
  {
    store = createSurfaceSelectionStore(),
    dispatch = vi.fn(),
    treatmentFor = () => undefined,
  }: SectionOptions = {},
) {
  return render(
    createElement(SurfaceSelectionProvider, {
      store,
      children: createElement(RoofFinishSection, { roof, treatmentFor, recent: [], dispatch }),
    }),
  )
}

export function appliesTo() {
  return screen.getByRole('group', { name: 'Applies to' })
}

export function optionLabels(): (string | null)[] {
  return within(appliesTo())
    .getAllByRole('button')
    .map((button) => button.textContent)
}

export function pressedOptions(): (string | null)[] {
  return within(appliesTo())
    .getAllByRole('button')
    .filter((button) => button.getAttribute('aria-pressed') === 'true')
    .map((button) => button.textContent)
}

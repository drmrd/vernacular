import type { ReactElement } from 'react'
import {
  assignSurfaceTreatment,
  builtinCladdingPatterns,
  getEntry,
  surfaceKey,
  surfaceTint,
  type CladdingMaterial,
  type CladdingPattern,
  type Color,
  type PatternFinish,
  type ProjectCommand,
  type SurfaceRef,
  type SurfaceTreatment,
  type UnitPreferences,
} from '../../core'
import { BrickSizeFields } from './brick-size-fields'
import { CladdingSizeField } from './cladding-size-field'
import { ColorChoices } from './color-choices'

export interface CladdingValuesProps {
  surface: SurfaceRef
  /** The finish the surface shows now. */
  treatment: SurfaceTreatment | undefined
  recent: Color[]
  preferences: UnitPreferences
  dispatch: (command: ProjectCommand) => void
}

// A material with no entry has no unit to size. Brick has fields of its own.
const SIZE_LABELS: Partial<Record<CladdingMaterial, string>> = {
  stone: 'Course height',
  wood: 'Exposure',
}

const MORTAR_MATERIALS: ReadonlySet<CladdingMaterial> = new Set(['brick', 'stone'])

function sizeLabelFor({ material, motif }: CladdingPattern): string | undefined {
  return motif.kind === 'battens' ? 'Board spacing' : SIZE_LABELS[material]
}

interface MortarColorProps {
  treatment: PatternFinish
  recent: Color[]
  onChange: (treatment: SurfaceTreatment) => void
}

function MortarColor({ treatment, recent, onChange }: MortarColorProps) {
  const { colors } = treatment
  return (
    <fieldset>
      <legend>Mortar</legend>
      <ColorChoices
        searchLabel="Search mortar colors"
        chosenHex={colors[1]?.srgbHex}
        recent={recent}
        onChoose={(mortar) =>
          onChange({ ...treatment, colors: [surfaceTint(treatment), mortar, ...colors.slice(2)] })
        }
      />
    </fieldset>
  )
}

/** The mortar color of the cladding that a surface shows, and its unit size or the size of its
 * bricks. */
export function CladdingValues({
  surface,
  treatment,
  recent,
  preferences,
  dispatch,
}: CladdingValuesProps): ReactElement | null {
  if (treatment?.kind !== 'pattern') return null
  const cladding = getEntry(builtinCladdingPatterns, treatment.patternId)
  if (cladding === undefined) return null
  const sizeLabel = sizeLabelFor(cladding)
  const sizing = { surface, treatment, preferences }
  return (
    <>
      {MORTAR_MATERIALS.has(cladding.material) && (
        <MortarColor
          treatment={treatment}
          recent={recent}
          onChange={(changed) => dispatch(assignSurfaceTreatment(surface, changed))}
        />
      )}
      {cladding.motif.kind === 'bond' && <BrickSizeFields {...sizing} dispatch={dispatch} />}
      {/* A live field keeps a refused text until the stored value changes, so each surface
          and each cladding gets a field of its own. */}
      {sizeLabel !== undefined && (
        <CladdingSizeField
          {...sizing}
          key={`${surfaceKey(surface)} ${treatment.patternId}`}
          label={sizeLabel}
        />
      )}
    </>
  )
}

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
import { LiveLengthField } from '../plan/length-field'
import { CLADDING_FIELD_UNITS } from './cladding-field-units'
import { ColorChoices } from './color-choices'

export interface CladdingValuesProps {
  surface: SurfaceRef
  /** The finish the surface shows now. */
  treatment: SurfaceTreatment | undefined
  recent: Color[]
  preferences: UnitPreferences
  dispatch: (command: ProjectCommand) => void
}

// A material with no entry has no unit to size.
const SIZE_LABELS: Partial<Record<CladdingMaterial, string>> = {
  brick: 'Course height',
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

/** The mortar color and the unit size of the cladding that a surface shows. */
export function CladdingValues({
  surface,
  treatment,
  recent,
  preferences,
  dispatch,
}: CladdingValuesProps): ReactElement | null {
  if (treatment?.kind !== 'pattern') return null
  const cladding = getEntry(builtinCladdingPatterns, treatment.patternId)
  const sizeLabel = cladding && sizeLabelFor(cladding)
  if (cladding === undefined || sizeLabel === undefined) return null
  const key = surfaceKey(surface)
  return (
    <>
      {MORTAR_MATERIALS.has(cladding.material) && (
        <MortarColor
          treatment={treatment}
          recent={recent}
          onChange={(changed) => dispatch(assignSurfaceTreatment(surface, changed))}
        />
      )}
      {/* A live field keeps a refused text until the stored value changes, so each surface
          and each cladding gets a field of its own. */}
      <LiveLengthField
        key={`${key} ${treatment.patternId}`}
        inputId={`cladding-size-${key}`}
        label={sizeLabel}
        valueMm={treatment.scale}
        preferences={preferences}
        startUnits={CLADDING_FIELD_UNITS}
        onApplyMm={(scale, apply) =>
          apply(assignSurfaceTreatment(surface, { ...treatment, scale }))
        }
      />
    </>
  )
}

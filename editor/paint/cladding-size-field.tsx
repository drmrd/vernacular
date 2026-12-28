import type { ReactElement } from 'react'
import {
  assignSurfaceTreatment,
  surfaceKey,
  type PatternFinish,
  type SurfaceRef,
  type UnitPreferences,
} from '../../core'
import { LiveLengthField } from '../plan/length-field'
import { CLADDING_FIELD_UNITS } from './cladding-field-units'

export interface CladdingSizeFieldProps {
  surface: SurfaceRef
  treatment: PatternFinish
  label: string
  preferences: UnitPreferences
}

/** The size of one unit of a cladding: a course, an exposure, or the space between battens. */
export function CladdingSizeField({
  surface,
  treatment,
  label,
  preferences,
}: CladdingSizeFieldProps): ReactElement {
  return (
    <LiveLengthField
      inputId={`cladding-size-${surfaceKey(surface)}`}
      label={label}
      valueMm={treatment.scale}
      preferences={preferences}
      startUnits={CLADDING_FIELD_UNITS}
      onApplyMm={(scale, apply) => apply(assignSurfaceTreatment(surface, { ...treatment, scale }))}
    />
  )
}

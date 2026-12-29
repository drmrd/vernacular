import { useRef, type ReactElement } from 'react'
import {
  assignSurfaceTreatment,
  surfaceKey,
  type PatternFinish,
  type SurfaceRef,
  type UnitPreferences,
} from '../../core'
import { LengthField } from '../plan/length-field'
import type { CommitOutcome } from '../plan/rejection-message'
import { useLiveEdit } from '../plan/use-live-edit'
import { CLADDING_FIELD_UNITS } from './cladding-field-units'

export interface CladdingSizeFieldProps {
  surface: SurfaceRef
  treatment: PatternFinish
  label: string
  preferences: UnitPreferences
}

/** The unit size of a cladding or an interior covering, under the name that its pattern gives it. */
export function CladdingSizeField({
  surface,
  treatment,
  label,
  preferences,
}: CladdingSizeFieldProps): ReactElement {
  const liveEdit = useLiveEdit()
  const editedSurface = useRef(surface)

  // Each value of an edit replaces the one before it, and with it the record that the first value
  // made for a room. So the surface from before the edit stands until the edit ends.
  function applyScale(scale: number): CommitOutcome {
    if (!liveEdit.isOpen()) editedSurface.current = surface
    return liveEdit.apply(assignSurfaceTreatment(editedSurface.current, { ...treatment, scale }))
  }

  return (
    <LengthField
      inputId={`cladding-size-${surfaceKey(surface)}`}
      label={label}
      valueMm={treatment.scale}
      preferences={preferences}
      startUnits={CLADDING_FIELD_UNITS}
      liveEdit={liveEdit}
      onCommitMm={applyScale}
    />
  )
}

import type { ReactElement } from 'react'
import {
  setWallThickness,
  WALL_THICKNESS_FROM_PROFILE_MESSAGE,
  type ProjectCommand,
  type UnitPreferences,
} from '../../core'
import { LengthField } from './length-field'
import type { CommitOutcome } from './rejection-message'

const SET_BY_PROFILE = { readOnly: true, notice: `${WALL_THICKNESS_FROM_PROFILE_MESSAGE}.` }

export interface WallThicknessEditorProps {
  floorId: string
  wallId: string
  /** The thickness that is drawn. */
  thickness: number
  /** The construction profile sets the thickness, so the field cannot be typed in. */
  fromProfile?: boolean
  dispatch: (command: ProjectCommand) => CommitOutcome
  preferences: UnitPreferences
}

export function WallThicknessEditor({
  floorId,
  wallId,
  thickness,
  fromProfile,
  dispatch,
  preferences,
}: WallThicknessEditorProps): ReactElement {
  return (
    <LengthField
      inputId={`wall-thickness-${wallId}`}
      label="Thickness"
      valueMm={thickness}
      preferences={preferences}
      onCommitMm={(mm) => dispatch(setWallThickness(floorId, wallId, mm))}
      {...(fromProfile ? SET_BY_PROFILE : {})}
    />
  )
}

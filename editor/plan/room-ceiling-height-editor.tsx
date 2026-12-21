import type { ReactElement } from 'react'
import {
  setRoomCeilingHeight,
  type ProjectCommand,
  type RoomTarget,
  type UnitPreferences,
} from '../../core'
import { LengthField } from './length-field'
import type { CommitOutcome } from './rejection-message'

export interface RoomCeilingHeightEditorProps {
  target: RoomTarget
  ceilingHeight: number
  dispatch: (command: ProjectCommand) => CommitOutcome
  preferences: UnitPreferences
}

export function RoomCeilingHeightEditor({
  target,
  ceilingHeight,
  dispatch,
  preferences,
}: RoomCeilingHeightEditorProps): ReactElement {
  return (
    <LengthField
      inputId={`room-ceiling-height-${target.roomId}`}
      label="Ceiling height"
      valueMm={ceilingHeight}
      preferences={preferences}
      onCommitMm={(mm) => dispatch(setRoomCeilingHeight(target, mm))}
    />
  )
}

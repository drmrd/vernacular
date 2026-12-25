import { setRoomSubPurpose, type ProjectCommand, type RoomTarget } from '../../core'
import { NameField } from './name-field'

export interface RoomSubPurposeEditorProps {
  target: RoomTarget
  subPurpose: string | undefined
  dispatch: (command: ProjectCommand) => void
}

export function RoomSubPurposeEditor({ target, subPurpose, dispatch }: RoomSubPurposeEditorProps) {
  return (
    <NameField
      inputId={`room-sub-purpose-${target.roomId}`}
      label="Sub-purpose"
      name={subPurpose ?? ''}
      onCommit={(typed) => dispatch(setRoomSubPurpose(target, typed === '' ? undefined : typed))}
    />
  )
}

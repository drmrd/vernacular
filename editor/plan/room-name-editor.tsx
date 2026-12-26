import type { ReactElement } from 'react'
import { setRoomName, type RoomTarget } from '../../core'
import { NameField } from './name-field'

export interface RoomNameEditorProps {
  target: RoomTarget
  name: string
  dispatch: (command: ReturnType<typeof setRoomName>) => void
}

export function RoomNameEditor({ target, name, dispatch }: RoomNameEditorProps): ReactElement {
  return (
    <NameField
      inputId={`room-name-${target.roomId}`}
      name={name}
      onCommit={(typed) => dispatch(setRoomName(target, typed))}
    />
  )
}

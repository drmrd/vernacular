import { useState, type KeyboardEvent } from 'react'
import { setRoomSubPurpose, type ProjectCommand, type RoomTarget } from '../../core'
import { Field, isComposingKey } from '../design-system'

export interface RoomSubPurposeEditorProps {
  target: RoomTarget
  subPurpose: string | undefined
  dispatch: (command: ProjectCommand) => void
}

export function RoomSubPurposeEditor({ target, subPurpose, dispatch }: RoomSubPurposeEditorProps) {
  const [text, setText] = useState(subPurpose ?? '')
  const inputId = `room-sub-purpose-${target.roomId}`

  function commit() {
    dispatch(setRoomSubPurpose(target, text === '' ? undefined : text))
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter' && !isComposingKey(event)) {
      commit()
    }
  }

  return (
    <Field htmlFor={inputId} label="Sub-purpose">
      <input
        id={inputId}
        type="text"
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={handleKeyDown}
      />
    </Field>
  )
}

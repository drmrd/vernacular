import { useRef, useState, type KeyboardEvent } from 'react'
import { setRoomSubPurpose, type ProjectCommand, type RoomTarget } from '../../core'
import { Field, isComposingKey } from '../design-system'

export interface RoomSubPurposeEditorProps {
  target: RoomTarget
  subPurpose: string | undefined
  dispatch: (command: ProjectCommand) => void
}

export function RoomSubPurposeEditor({ target, subPurpose, dispatch }: RoomSubPurposeEditorProps) {
  const [text, setText] = useState(subPurpose ?? '')
  // The prop can still hold the old value when a blur follows Enter.
  const sentText = useRef(subPurpose ?? '')
  const inputId = `room-sub-purpose-${target.roomId}`

  function commit() {
    sentText.current = text
    dispatch(setRoomSubPurpose(target, text === '' ? undefined : text))
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter' && !isComposingKey(event)) {
      commit()
    }
  }

  function handleBlur() {
    if (text !== sentText.current) {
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
        onBlur={handleBlur}
      />
    </Field>
  )
}

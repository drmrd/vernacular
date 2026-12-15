import { useState, type KeyboardEvent } from 'react'
import { setRoomName, type RoomTarget } from '../../core'
import { Field, isComposingKey } from '../design-system'

export interface RoomNameEditorProps {
  target: RoomTarget
  name: string
  dispatch: (command: ReturnType<typeof setRoomName>) => void
}

export function RoomNameEditor({ target, name, dispatch }: RoomNameEditorProps) {
  const [text, setText] = useState(name)
  const inputId = `room-name-${target.roomId}`

  function commit() {
    dispatch(setRoomName(target, text))
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter' && !isComposingKey(event)) {
      commit()
    }
  }

  return (
    <Field htmlFor={inputId} label="Name">
      <input
        id={inputId}
        type="text"
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={handleKeyDown}
        onBlur={commit}
      />
    </Field>
  )
}

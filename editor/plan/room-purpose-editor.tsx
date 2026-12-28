import {
  builtinRoomPurposes,
  getEntry,
  setRoomPurpose,
  type ProjectCommand,
  type RoomPurposeId,
  type RoomTarget,
} from '../../core'
import { Field, UnknownOption } from '../design-system'

export interface RoomPurposeEditorProps {
  target: RoomTarget
  purpose: RoomPurposeId | undefined
  dispatch: (command: ProjectCommand) => void
}

/**
 * Tags a room with a primary purpose drawn from the built-in room-purpose
 * registry. The controlled select reflects the stored override directly, with a
 * leading "Untagged" option that clears the purpose, and dispatches a
 * set-purpose command on change.
 */
export function RoomPurposeEditor({ target, purpose, dispatch }: RoomPurposeEditorProps) {
  const storedId = purpose ?? ''
  const inputId = `room-purpose-${target.roomId}`

  function handleChange(event: React.ChangeEvent<HTMLSelectElement>) {
    const value = event.target.value
    dispatch(setRoomPurpose(target, value === '' ? undefined : value))
  }

  return (
    <Field htmlFor={inputId} label="Purpose">
      <select id={inputId} value={storedId} onChange={handleChange}>
        <option value="">Untagged</option>
        {Object.values(builtinRoomPurposes.entries).map((entry) => (
          <option key={entry.id} value={entry.id}>
            {entry.displayName['en-US']}
          </option>
        ))}
        <UnknownOption
          value={storedId}
          known={storedId === '' || getEntry(builtinRoomPurposes, storedId) !== undefined}
        />
      </select>
    </Field>
  )
}

import {
  builtinStyles,
  getEntry,
  setRoomStyle,
  type ProjectCommand,
  type RoomTarget,
  type StyleTag,
} from '../../core'
import { Field, UnknownOption } from '../design-system'

export interface RoomStyleEditorProps {
  target: RoomTarget
  style: StyleTag | undefined
  dispatch: (command: ProjectCommand) => void
}

/**
 * Tags a room with a style drawn from the built-in style registry. The
 * controlled select reflects the stored style override's id directly, with a
 * leading "Inherit" option that clears the override so the room inherits its
 * style, and dispatches a set-style command on change.
 */
export function RoomStyleEditor({ target, style, dispatch }: RoomStyleEditorProps) {
  const storedId = style?.styleId ?? ''
  const inputId = `room-style-${target.roomId}`

  function handleChange(event: React.ChangeEvent<HTMLSelectElement>) {
    const value = event.target.value
    dispatch(setRoomStyle(target, value === '' ? undefined : { styleId: value }))
  }

  return (
    <Field htmlFor={inputId} label="Style">
      <select id={inputId} value={storedId} onChange={handleChange}>
        <option value="">Inherit</option>
        {Object.values(builtinStyles.entries).map((entry) => (
          <option key={entry.id} value={entry.id}>
            {entry.displayName['en-US']}
          </option>
        ))}
        <UnknownOption
          value={storedId}
          known={storedId === '' || getEntry(builtinStyles, storedId) !== undefined}
        />
      </select>
    </Field>
  )
}

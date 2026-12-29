import { useId } from 'react'
import { Field } from '../design-system'
import { faceKey } from './face-runs'
import type { NamedWall } from './finish-area-walls'

interface OneWallFieldProps {
  /** Absent when the part is on no wall of the list. */
  wall: NamedWall | undefined
  walls: readonly NamedWall[]
  onChoose: (wall: NamedWall) => void
}

/** The one wall of an accent panel, of a wrap around the corners, or of an outline. */
export function OneWallField({ wall, walls, onChoose }: OneWallFieldProps) {
  const selectId = useId()
  return (
    <Field htmlFor={selectId} label="Wall">
      <select
        id={selectId}
        className="ds-field__control"
        value={wall ? faceKey(wall.face) : ''}
        onChange={({ target }) => {
          const chosen = walls.find(({ face }) => faceKey(face) === target.value)
          if (chosen) onChoose(chosen)
        }}
      >
        {wall === undefined && (
          <option value="" disabled>
            Choose a wall
          </option>
        )}
        {walls.map(({ face, name }) => (
          <option key={faceKey(face)} value={faceKey(face)}>
            {name}
          </option>
        ))}
      </select>
    </Field>
  )
}

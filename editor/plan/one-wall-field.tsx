import { useId } from 'react'
import { Field } from '../design-system'
import { faceKey } from './face-runs'
import type { NamedWall } from './finish-area-walls'

interface OneWallFieldProps {
  label?: string
  /** Absent when the part is on no wall of the list. */
  wall: NamedWall | undefined
  walls: readonly NamedWall[]
  onChoose: (wall: NamedWall) => void
}

/** The one wall of an accent panel, of a wrap around the corners, of an outline, or of a point. */
export function OneWallField({ label = 'Wall', wall, walls, onChoose }: OneWallFieldProps) {
  const selectId = useId()
  return (
    <Field htmlFor={selectId} label={label}>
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

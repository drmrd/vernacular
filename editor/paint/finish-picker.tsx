import {
  assignSurfacePaint,
  builtinFinishes,
  type Color,
  type ProjectCommand,
  type SurfaceRef,
} from '../../core'

export interface FinishPickerProps {
  surface: SurfaceRef
  color: Color
  finishId: string
  dispatch: (command: ProjectCommand) => void
}

/** Render a hyphenated registry id as a human-readable Title-Case label. */
function titleCaseId(id: string): string {
  return id
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('-')
}

export function FinishPicker({ surface, color, finishId, dispatch }: FinishPickerProps) {
  return (
    <fieldset>
      <legend>Finish</legend>
      {Object.keys(builtinFinishes.entries).map((id) => (
        <label key={id}>
          <input
            type="radio"
            name="finish"
            value={id}
            checked={id === finishId}
            onChange={() => dispatch(assignSurfacePaint(surface, color, id))}
          />
          {titleCaseId(id)}
        </label>
      ))}
    </fieldset>
  )
}

import { useState, type KeyboardEvent, type ReactElement } from 'react'
import { Field, isComposingKey } from '../design-system'
import { DEG_TO_RAD, formatDegrees } from './angles'

export interface AngleFieldProps {
  inputId: string
  /** Replaces the default visible label, for a field that sits beside another angle field. */
  label?: string
  /** The current angle in radians; the field shows and reads it in degrees. */
  rotation: number
  /** Receives the committed angle in radians, on Enter or on blur. */
  onCommit: (rotation: number) => void
}

/**
 * The shared free-angle entry field for an inspector: it renders an angle in
 * degrees, since that is what people type, and commits it back in radians, the
 * unit the model and the rotation commands carry. An entry that does not parse
 * as a finite number commits nothing, leaving the last good angle standing. An
 * entry that still reads as the field seeded or last committed it commits nothing
 * either: the text is rounded, so committing it would shift a finer angle.
 *
 * Seed-once contract, which both the stair and furniture inspectors depend on:
 * the text seeds from `rotation` at mount and never re-seeds, so a half-typed
 * entry survives an unrelated re-render. A caller that needs the field to pick
 * up a new angle (the selection changed, or an undo restored a different one)
 * must remount it with a React key over the selected entity and its rotation.
 */
export function AngleField({
  inputId,
  label = 'Angle (deg)',
  rotation,
  onCommit,
}: AngleFieldProps): ReactElement {
  const [text, setText] = useState(formatDegrees(rotation))
  const [settledText, setSettledText] = useState(text)

  function commit(): void {
    if (text === settledText) return
    const committed = Number.parseFloat(text) * DEG_TO_RAD
    if (!Number.isFinite(committed)) return
    const committedText = formatDegrees(committed)
    setText(committedText)
    setSettledText(committedText)
    onCommit(committed)
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
    if (event.key === 'Enter' && !isComposingKey(event)) {
      commit()
    }
  }

  return (
    <Field htmlFor={inputId} label={label}>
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

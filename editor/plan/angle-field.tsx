import type { KeyboardEvent, ReactElement } from 'react'
import { Field, isComposingKey } from '../design-system'
import { useFollowingText } from '../elements/use-following-text'
import { DEG_TO_RAD, formatDegrees } from './angles'

export interface AngleFieldProps {
  inputId: string
  /** Replaces the default visible label, for a field that sits beside another angle field. */
  label?: string
  /** The current angle in radians; the field shows and reads it in degrees. */
  rotation: number
  /** Receives the committed angle in radians, on Enter or on blur. */
  onCommit: (rotation: number) => void
  /**
   * Receives the angle in radians at each edit that leaves a finite one in the text. For a caller
   * that shows the angle while the user types it; the text stays as typed.
   */
  onTypedAngle?: (rotation: number) => void
}

function angleOf(text: string): number | undefined {
  const angle = Number.parseFloat(text) * DEG_TO_RAD
  return Number.isFinite(angle) ? angle : undefined
}

function useAngleEntry({
  rotation,
  onCommit,
  onTypedAngle,
}: Pick<AngleFieldProps, 'rotation' | 'onCommit' | 'onTypedAngle'>) {
  const shown = formatDegrees(rotation)
  const { text, edited, typeText, settle } = useFollowingText(shown)

  function type(typed: string): void {
    typeText(typed)
    const angle = angleOf(typed)
    if (angle !== undefined) onTypedAngle?.(angle)
  }

  function commit(): void {
    const angle = angleOf(text)
    if (!edited || angle === undefined) return
    const committedText = formatDegrees(angle)
    typeText(committedText)
    settle()
    if (committedText !== shown) onCommit(angle)
  }

  function blur(): void {
    commit()
    settle()
  }

  return { text, type, commit, blur }
}

/**
 * The shared free-angle entry field for an inspector: it renders an angle in
 * degrees, since that is what people type, and commits it back in radians, the
 * unit the model and the rotation commands carry. An entry that does not parse
 * as a finite number commits nothing, leaving the last good angle standing. An
 * entry that reads as the angle shown commits nothing either: the text is
 * rounded, so committing it would shift a finer angle (30.46 typed over a shown
 * 30.46 leaves 30.456 alone). The text follows a new `rotation` unless an edit
 * is pending, so a half-typed entry survives an unrelated re-render.
 */
export function AngleField(props: AngleFieldProps): ReactElement {
  const { inputId, label = 'Angle (deg)' } = props
  const entry = useAngleEntry(props)

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
    if (event.key === 'Enter' && !isComposingKey(event)) {
      entry.commit()
    }
  }

  return (
    <Field htmlFor={inputId} label={label}>
      <input
        id={inputId}
        type="text"
        value={entry.text}
        onChange={(event) => entry.type(event.target.value)}
        onKeyDown={handleKeyDown}
        onBlur={entry.blur}
      />
    </Field>
  )
}

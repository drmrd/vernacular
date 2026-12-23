import type { KeyboardEvent, ReactElement } from 'react'
import { Field, isComposingKey } from '../design-system'
import { useErrorUntilFollow } from '../elements/use-error-until-follow'
import { useFollowingText } from '../elements/use-following-text'
import { useTurnedReadOnly } from '../elements/use-turned-read-only'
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
   * Receives the angle in radians at each edit that leaves a plain decimal in the text. For a caller
   * that shows the angle while the user types it; the text stays as typed.
   */
  onTypedAngle?: (rotation: number) => void
  /** An explanation from the field's owner. A rejected entry takes its place. */
  notice?: string
  /** An angle that the field shows and that cannot be typed. The field still takes focus. */
  readOnly?: boolean
}

const REFUSED_ANGLE_HINT = 'Enter an angle in degrees, such as 45'
const SIGNED_PLAIN_DECIMAL = /^-?(\d+\.?\d*|\.\d+)$/

/** The angle in radians for the typed degrees, or undefined when the text is no plain decimal. */
function angleOf(text: string): number | undefined {
  const trimmed = text.trim()
  const angle = SIGNED_PLAIN_DECIMAL.test(trimmed) ? Number(trimmed) * DEG_TO_RAD : NaN
  return Number.isFinite(angle) ? angle : undefined
}

// A refused entry is settled on blur, so the next outside change shows the stored angle; the hint
// stays until then, or until the text reads as an angle. A field that turns read-only drops both.
function useAngleEntry({ rotation, onCommit, onTypedAngle, readOnly }: AngleFieldProps) {
  const shown = formatDegrees(rotation)
  const { text, edited, followCount, typeText, settle, settleOn } = useFollowingText(shown)
  const [error, setError] = useErrorUntilFollow(followCount)
  if (useTurnedReadOnly(readOnly)) {
    settleOn(shown)
    setError(null)
  }

  function typeEntry(typed: string): void {
    typeText(typed)
    const angle = angleOf(typed)
    if (angle === undefined) return
    setError(null)
    onTypedAngle?.(angle)
  }

  function commit(): void {
    if (!edited) return
    const angle = angleOf(text)
    if (angle === undefined) {
      setError(REFUSED_ANGLE_HINT)
      return
    }
    const committedText = formatDegrees(angle)
    settleOn(committedText)
    if (committedText !== shown) onCommit(angle)
  }

  function blur(): void {
    commit()
    settle()
  }

  return { text, error, typeEntry, commit, blur }
}

/**
 * The shared free-angle entry field for an inspector: it renders an angle in
 * degrees, since that is what people type, and commits it back in radians, the
 * unit the model and the rotation commands carry. An entry that is no plain
 * decimal, an empty one included, commits nothing: the text stays, marked
 * invalid with a hint, and the last good angle stands. An entry that reads as
 * the angle shown commits nothing either: the text is rounded, so committing it
 * would shift a finer angle (30.46 typed over a shown 30.46 leaves 30.456
 * alone). The text follows a new `rotation` unless an edit is pending, so a
 * half-typed entry survives an unrelated re-render.
 */
export function AngleField(props: AngleFieldProps): ReactElement {
  const { inputId, label = 'Angle (deg)', notice, readOnly } = props
  const entry = useAngleEntry(props)

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
    if (event.key === 'Enter' && !isComposingKey(event)) {
      entry.commit()
    }
  }

  return (
    <Field htmlFor={inputId} label={label} hint={entry.error ?? notice}>
      <input
        id={inputId}
        type="text"
        value={entry.text}
        readOnly={readOnly}
        aria-invalid={entry.error === null ? undefined : 'true'}
        onChange={(event) => entry.typeEntry(event.target.value)}
        onKeyDown={handleKeyDown}
        onBlur={entry.blur}
      />
    </Field>
  )
}

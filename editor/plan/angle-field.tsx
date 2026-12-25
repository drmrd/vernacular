import type { KeyboardEvent, ReactElement } from 'react'
import { Field, isComposingKey } from '../design-system'
import { useErrorUntilFollow } from '../elements/use-error-until-follow'
import { useFollowingText } from '../elements/use-following-text'
import { useTurnedReadOnly } from '../elements/use-turned-read-only'
import { DEG_TO_RAD, formatDegrees } from './angles'
import { parsePlainDecimal } from './plain-decimal'
import { commitRefusal, type CommitOutcome } from './rejection-message'
import { useLiveEdit, type ApplyCommand } from './use-live-edit'
import { useLiveEntry, type EntryReading, type LiveEntryEdit } from './use-live-entry'

export interface AngleFieldProps {
  inputId: string
  /** Replaces the default visible label, for a field that sits beside another angle field. */
  label?: string
  /** The current angle in radians; the field shows and reads it in degrees. */
  rotation: number
  /** Receives the committed angle in radians, on Enter or on blur. The field shows a refusal of it. */
  onCommit: (rotation: number) => CommitOutcome
  /**
   * Receives the angle in radians at each edit that leaves a plain decimal in the text. For a caller
   * that shows the angle while the user types it; the text stays as typed. A field with `liveEdit`
   * applies the angle instead and does not call it.
   */
  onTypedAngle?: (rotation: number) => void
  /** Applies the angle through `onCommit` while it is typed, as one edit that this ends. */
  liveEdit?: LiveEntryEdit | undefined
  /** An explanation from the field's owner. A rejected entry takes its place. */
  notice?: string
  /** An angle that the field shows and that cannot be typed. The field still takes focus. */
  readOnly?: boolean
}

const REFUSED_ANGLE_HINT = 'Enter an angle in degrees, such as 45'

/** The angle in radians for the typed degrees, or undefined when the text is no plain decimal. */
function angleOf(text: string): number | undefined {
  const degrees = parsePlainDecimal(text)
  const angle = degrees === undefined ? NaN : degrees * DEG_TO_RAD
  return Number.isFinite(angle) ? angle : undefined
}

function readAngle(text: string): EntryReading {
  const value = angleOf(text)
  return value === undefined ? { problem: REFUSED_ANGLE_HINT, halfTyped: true } : { value }
}

// The typed text and the hint of a refused one. A field that turns read-only drops both.
function useAngleDraft(shown: string, readOnly: boolean | undefined) {
  const following = useFollowingText(shown)
  const [error, setError] = useErrorUntilFollow(following.followCount)
  const showStored = (): void => {
    following.settleOn(shown)
    setError(null)
  }
  if (useTurnedReadOnly(readOnly)) showStored()
  return { ...following, error, setError, showStored }
}

// A refused entry is settled, so the next outside change shows the stored angle. Until then the hint
// stays while the text is no angle, and the sentence of a rule while no angle is accepted.
function useAngleEntry(props: AngleFieldProps) {
  const { rotation, onCommit, onTypedAngle, liveEdit, readOnly } = props
  const shown = formatDegrees(rotation)
  const draft = useAngleDraft(shown, readOnly)
  const { text, edited, error, setError, typeText, settle, settleOn } = draft
  const send = (angle: number): CommitOutcome =>
    formatDegrees(angle) === shown ? undefined : onCommit(angle)
  const live = useLiveEntry({
    liveEdit,
    storedValue: rotation,
    storedText: shown,
    draft,
    read: readAngle,
    send,
  })

  function typeEntry(typed: string): void {
    typeText(typed)
    const angle = angleOf(typed)
    if (angle === undefined) return
    if (error === REFUSED_ANGLE_HINT) setError(null)
    onTypedAngle?.(angle)
  }

  function commit(): void {
    if (!edited && error === null) return
    const angle = angleOf(text)
    if (angle === undefined) {
      setError(REFUSED_ANGLE_HINT)
      return
    }
    const refusal = commitRefusal(() => send(angle))
    setError(refusal)
    if (refusal === null) settleOn(formatDegrees(angle))
    else settle()
  }

  function blur(): void {
    if (edited) commit()
    settle()
  }

  return { text, error, typeEntry, commit, blur, showStored: draft.showStored, live }
}

/**
 * The shared free-angle entry field for an inspector: it renders an angle in
 * degrees, since that is what people type, but takes and gives radians. An owner
 * whose model stores degrees converts on the way in with `DEG_TO_RAD` and on the
 * way out with `storedDegrees`. An entry that is no plain decimal, an empty one
 * included, commits nothing: the text stays, marked invalid with a hint, and the
 * last good angle stands. An entry that reads as the angle shown commits nothing
 * either: the text is rounded, so committing it would shift a finer angle (30.46
 * typed over a shown 30.46 leaves 30.456 alone). An angle that a rule refuses
 * stays in the field too, marked, with the sentence of the rule. The text follows
 * a new `rotation` unless an edit is pending, so a half-typed entry survives an
 * unrelated re-render.
 */
export function AngleField(props: AngleFieldProps): ReactElement {
  const { inputId, label = 'Angle (deg)', notice, readOnly } = props
  const entry = useAngleEntry(props)
  const errorRole = entry.error === null ? undefined : (entry.live.errorRole ?? 'alert')

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
    if (isComposingKey(event)) return
    if (event.key === 'Enter') entry.commit()
    if (event.key === 'Escape') entry.showStored()
  }

  return (
    <Field htmlFor={inputId} label={label} hint={entry.error ?? notice} hintRole={errorRole}>
      <input
        id={inputId}
        type="text"
        value={entry.text}
        readOnly={readOnly}
        aria-invalid={entry.error === null ? undefined : 'true'}
        onChange={(event) => entry.typeEntry(event.target.value)}
        onKeyDown={handleKeyDown}
        onBlur={entry.blur}
        {...entry.live.inputHandlers}
      />
    </Field>
  )
}

export type LiveAngleFieldProps = Pick<AngleFieldProps, 'inputId' | 'label' | 'rotation'> & {
  /** Sends the command for an angle through `apply`, as the content of this field's own edit. */
  onApply: (rotation: number, apply: ApplyCommand) => CommitOutcome
}

/** An angle field that holds its own live edit, so the project follows the angle while it is typed. */
export function LiveAngleField({ onApply, ...field }: LiveAngleFieldProps): ReactElement {
  const liveEdit = useLiveEdit()
  return (
    <AngleField
      {...field}
      liveEdit={liveEdit}
      onCommit={(rotation) => onApply(rotation, liveEdit.apply)}
    />
  )
}

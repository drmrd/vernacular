import type { KeyboardEvent, ReactElement } from 'react'
import type { UnitSystem } from '../../core'
import { Field, isComposingKey, Stack } from '../design-system'
import { commitRefusal, type CommitOutcome } from '../plan/rejection-message'
import { useLiveEdit, type ApplyCommand } from '../plan/use-live-edit'
import { useLiveEntry, type EntryReading, type LiveEntryEdit } from '../plan/use-live-entry'
import {
  formatPitch,
  isPitchText,
  parsePitch,
  parsePitchOrLevel,
  pitchHint,
  pitchOrLevelRangeMessage,
  pitchRangeMessage,
} from './pitch-entry'
import { useErrorUntilFollow } from './use-error-until-follow'
import { useFollowingText } from './use-following-text'
import './pitch-field.css'

export interface PitchFieldProps {
  inputId: string
  label: string
  /** Rise over run. */
  pitch: number
  units: UnitSystem
  onCommitPitch: (pitch: number) => CommitOutcome
  /** Whether 0, a level plane, is a value of the field. */
  acceptsLevel?: boolean
  /** Applies the pitch through `onCommitPitch` while it is typed, as one edit that this ends. */
  liveEdit?: LiveEntryEdit | undefined
}

interface PitchRules {
  parse: (text: string, units: UnitSystem) => number | null
  rangeMessage: (units: UnitSystem) => string
}

const POSITIVE_PITCH: PitchRules = { parse: parsePitch, rangeMessage: pitchRangeMessage }
// A pitch that prints as 0 is level: the field would show 0 and could never be set to it again.
function parseLevelWhenPrintedAsZero(text: string, units: UnitSystem): number | null {
  const pitch = parsePitchOrLevel(text, units)
  return pitch !== null && Number(formatPitch(pitch, units)) === 0 ? 0 : pitch
}

const POSITIVE_OR_LEVEL_PITCH: PitchRules = {
  parse: parseLevelWhenPrintedAsZero,
  rangeMessage: pitchOrLevelRangeMessage,
}

function readPitch(text: string, units: UnitSystem, rules: PitchRules): EntryReading {
  const value = rules.parse(text, units)
  if (value !== null) return { value }
  if (!isPitchText(text)) return { problem: pitchHint(units), halfTyped: true }
  return { problem: rules.rangeMessage(units), halfTyped: false }
}

type PitchEntryProps = Pick<PitchFieldProps, 'pitch' | 'units' | 'onCommitPitch' | 'liveEdit'> & {
  rules: PitchRules
}

// Holds the editable text, which follows the formatted pitch unless an edit is pending. A refused
// value is settled on blur, so the next outside change shows the stored pitch; the error message
// (what to type, the range, or a rule rejection) stays until then.
function usePitchEntry({ pitch, units, onCommitPitch, rules, liveEdit }: PitchEntryProps) {
  const shown = formatPitch(pitch, units)
  const following = useFollowingText(shown)
  const { text, edited, followCount, typeText, settle, settleOn } = following
  const [error, setError] = useErrorUntilFollow(followCount)
  // The text is rounded, so a value that prints as the one shown would shift a finer pitch.
  const send = (value: number): CommitOutcome =>
    formatPitch(value, units) === shown ? undefined : onCommitPitch(value)
  const live = useLiveEntry({
    liveEdit,
    storedValue: pitch,
    storedText: shown,
    draft: { ...following, error, setError, showStored: () => settleOn(shown) },
    read: (typed) => readPitch(typed, units, rules),
    send,
  })
  const commit = () => {
    if (!edited && error === null) return
    const reading = readPitch(text, units, rules)
    if ('problem' in reading) {
      setError(reading.problem)
      return
    }
    const refusal = commitRefusal(() => send(reading.value))
    setError(refusal)
    if (refusal === null) settleOn(formatPitch(reading.value, units))
  }
  const blur = () => {
    commit()
    settle()
  }
  return { text, error, commit, blur, typeText, live }
}

/**
 * A roof pitch input: a rise in 12 in an imperial project, degrees in a metric one. Either project
 * also reads 6/12 and 35° as they are written. A value out of range commits nothing and shows the
 * accepted range, and a text that is no pitch commits nothing and shows what to type.
 */
export function PitchField(props: PitchFieldProps): ReactElement {
  const { inputId, label, units } = props
  const { pitch, onCommitPitch, acceptsLevel = false, liveEdit } = props
  const rules = acceptsLevel ? POSITIVE_OR_LEVEL_PITCH : POSITIVE_PITCH
  const entry = usePitchEntry({ pitch, units, onCommitPitch, rules, liveEdit })

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
    // An Enter inside a text composition belongs to the input method.
    if (event.key === 'Enter' && !isComposingKey(event)) entry.commit()
  }

  return (
    <div className="pitch-field">
      <Stack direction="horizontal" gap="space-2">
        <Field
          htmlFor={inputId}
          label={label}
          hint={entry.error ?? undefined}
          hintRole={entry.live.errorRole}
        >
          <input
            id={inputId}
            type="text"
            value={entry.text}
            aria-invalid={entry.error === null ? undefined : 'true'}
            onChange={(event) => entry.typeText(event.target.value)}
            onKeyDown={handleKeyDown}
            onBlur={entry.blur}
            {...entry.live.inputHandlers}
          />
        </Field>
        {units === 'imperial' ? <span className="pitch-field__unit">in 12</span> : null}
      </Stack>
    </div>
  )
}

export type LivePitchFieldProps = Omit<PitchFieldProps, 'onCommitPitch' | 'liveEdit'> & {
  /** Sends the command for a pitch through `apply`, as the content of this field's own edit. */
  onApplyPitch: (pitch: number, apply: ApplyCommand) => CommitOutcome
}

/** A pitch field that holds its own live edit, so the project follows the pitch while it is typed. */
export function LivePitchField({ onApplyPitch, ...field }: LivePitchFieldProps): ReactElement {
  const liveEdit = useLiveEdit()
  return (
    <PitchField
      {...field}
      liveEdit={liveEdit}
      onCommitPitch={(pitch) => onApplyPitch(pitch, liveEdit.apply)}
    />
  )
}

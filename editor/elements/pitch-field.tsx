import type { KeyboardEvent, ReactElement } from 'react'
import type { UnitSystem } from '../../core'
import { Field, isComposingKey, Stack } from '../design-system'
import {
  COMMIT_FAULT_MESSAGE,
  rejectionMessage,
  type CommitOutcome,
} from '../plan/rejection-message'
import {
  formatPitch,
  parsePitch,
  parsePitchOrLevel,
  pitchOrLevelRangeMessage,
  pitchRangeMessage,
} from './pitch-entry'
import { useErrorUntilFollow } from './use-error-until-follow'
import { useFollowingText } from './use-following-text'

export interface PitchFieldProps {
  inputId: string
  label: string
  /** Rise over run. */
  pitch: number
  units: UnitSystem
  onCommitPitch: (pitch: number) => CommitOutcome
  /** Whether 0, a level plane, is a value of the field. */
  acceptsLevel?: boolean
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

type PitchEntryProps = Pick<PitchFieldProps, 'pitch' | 'units' | 'onCommitPitch'> & {
  rules: PitchRules
}

// Holds the editable text, which follows the formatted pitch unless an edit is pending. A refused
// value is settled on blur, so the next outside change shows the stored pitch; the error message
// (the range hint or a rule rejection) stays until then.
function usePitchEntry({ pitch, units, onCommitPitch, rules }: PitchEntryProps) {
  const shown = formatPitch(pitch, units)
  const { text, edited, followCount, typeText, settle } = useFollowingText(shown)
  const [error, setError] = useErrorUntilFollow(followCount)
  const commit = () => {
    if (!edited && error === null) return
    const parsed = rules.parse(text, units)
    if (parsed === null) {
      setError(rules.rangeMessage(units))
      return
    }
    if (formatPitch(parsed, units) === shown) {
      setError(null)
      settle()
      return
    }
    let refusal: string | null
    try {
      refusal = rejectionMessage(onCommitPitch(parsed))
    } catch {
      refusal = COMMIT_FAULT_MESSAGE
    }
    setError(refusal)
    if (refusal === null) settle()
  }
  const blur = () => {
    commit()
    settle()
  }
  return { text, error, commit, blur, typeText }
}

/**
 * A roof pitch input: a rise in 12 in an imperial project, degrees in a metric one. A value out
 * of range commits nothing and shows the accepted range.
 */
export function PitchField(props: PitchFieldProps): ReactElement {
  const { inputId, label, units } = props
  const { pitch, onCommitPitch, acceptsLevel = false } = props
  const rules = acceptsLevel ? POSITIVE_OR_LEVEL_PITCH : POSITIVE_PITCH
  const entry = usePitchEntry({ pitch, units, onCommitPitch, rules })

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
    // An Enter inside a text composition belongs to the input method.
    if (event.key === 'Enter' && !isComposingKey(event)) entry.commit()
  }

  return (
    <Stack direction="horizontal" gap="space-2">
      <Field htmlFor={inputId} label={label} hint={entry.error ?? undefined}>
        <input
          id={inputId}
          type="text"
          value={entry.text}
          aria-invalid={entry.error === null ? undefined : 'true'}
          onChange={(event) => entry.typeText(event.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={entry.blur}
        />
      </Field>
      {units === 'imperial' ? <span>in 12</span> : null}
    </Stack>
  )
}

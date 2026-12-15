import { useState, type KeyboardEvent, type ReactElement } from 'react'
import type { UnitSystem } from '../../core'
import { Field, isComposingKey, Stack } from '../design-system'
import { lengthRejectionMessage } from '../plan/length-rejection-message'
import { formatPitch, parsePitch, pitchRangeMessage } from './pitch-entry'
import { useFollowingText } from './use-following-text'

export interface PitchFieldProps {
  inputId: string
  label: string
  /** Rise over run. */
  pitch: number
  units: UnitSystem
  onCommitPitch: (pitch: number) => void
}

// Holds the editable text, which follows the formatted pitch unless an edit is pending. A refused
// value is settled on blur, so the next outside change shows the stored pitch; the range hint
// stays until then.
function usePitchEntry({
  pitch,
  units,
  onCommitPitch,
}: Pick<PitchFieldProps, 'pitch' | 'units' | 'onCommitPitch'>) {
  const shown = formatPitch(pitch, units)
  const { text, edited, followCount, typeText, settle } = useFollowingText(shown)
  const [refused, setRefused] = useState<string | null>(null)
  const [seenFollowCount, setSeenFollowCount] = useState(followCount)
  if (seenFollowCount !== followCount) {
    setSeenFollowCount(followCount)
    setRefused(null)
  }
  const commit = () => {
    if (!edited) return
    const parsed = parsePitch(text, units)
    if (parsed === null) {
      setRefused(pitchRangeMessage(units))
      return
    }
    if (formatPitch(parsed, units) === shown) {
      setRefused(null)
      settle()
      return
    }
    try {
      onCommitPitch(parsed)
    } catch (err) {
      setRefused(lengthRejectionMessage(err, pitchRangeMessage(units)))
      return
    }
    setRefused(null)
    settle()
  }
  const blur = () => {
    commit()
    settle()
  }
  return { text, refused, commit, blur, typeText }
}

/**
 * A roof pitch input: a rise in 12 in an imperial project, degrees in a metric one. A value out
 * of range commits nothing and shows the accepted range.
 */
export function PitchField(props: PitchFieldProps): ReactElement {
  const { inputId, label, units } = props
  const { pitch, onCommitPitch } = props
  const entry = usePitchEntry({ pitch, units, onCommitPitch })

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
    // An Enter inside a text composition belongs to the input method.
    if (event.key === 'Enter' && !isComposingKey(event)) entry.commit()
  }

  return (
    <Stack direction="horizontal" gap="space-2">
      <Field htmlFor={inputId} label={label} hint={entry.refused ?? undefined}>
        <input
          id={inputId}
          type="text"
          value={entry.text}
          aria-invalid={entry.refused === null ? undefined : 'true'}
          onChange={(event) => entry.typeText(event.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={entry.blur}
        />
      </Field>
      {units === 'imperial' ? <span>in 12</span> : null}
    </Stack>
  )
}

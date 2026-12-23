import { useRef, useState, type KeyboardEvent, type ReactElement } from 'react'
import './length-field.css'
import {
  formatEntryMagnitude,
  parseLength,
  type AssumedUnit,
  type UnitPreferences,
  type UnitSystem,
} from '../../core'
import { Field, isComposingKey, Segmented, type SegmentedOption } from '../design-system'
import { useTurnedReadOnly } from '../elements/use-turned-read-only'
import { DEFAULT_ENTRY_UNIT } from './default-entry-unit'
import { commitRefusal, rejectionMessage, type CommitOutcome } from './rejection-message'

// parseLength throws for unparseable text, so the field says what it accepts.
const UNREADABLE_ENTRY_MESSAGE = 'Enter a number, or a length such as 2.4 m or 8 ft 6 in.'

// The selectable entry units per system, in display order. The value and label
// are both the unit string so the picker reads as plain "m / cm / mm".
const ENTRY_UNITS: Record<UnitSystem, readonly AssumedUnit[]> = {
  metric: ['m', 'cm', 'mm'],
  imperial: ['ft', 'in'],
}

function entryOptions(system: UnitSystem): SegmentedOption[] {
  return ENTRY_UNITS[system].map((unit) => ({ value: unit, label: unit }))
}

interface UnitPickerProps {
  label: string
  system: UnitSystem
  entryUnit: AssumedUnit
  onSelect: (value: string) => void
  onPress: () => void
}

// The entry-unit picker. The press handler flags an in-progress unit switch so the
// input's blur re-expresses the value instead of committing it. Naming the group
// through `title` keeps it out of label-text queries that target the input.
function UnitPicker({
  label,
  system,
  entryUnit,
  onSelect,
  onPress,
}: UnitPickerProps): ReactElement {
  return (
    <span className="length-field__unit" onMouseDown={onPress}>
      <Segmented
        title={`${label} unit`}
        options={entryOptions(system)}
        value={entryUnit}
        onSelect={onSelect}
      />
    </span>
  )
}

export interface LengthFieldProps {
  inputId: string
  label: string
  /** Absent shows an empty field, for an optional value that is not set. */
  valueMm: number | undefined
  preferences: UnitPreferences
  onCommitMm: (mm: number) => CommitOutcome
  /**
   * Offered when emptying the field is meaningful, such as removing an optional value.
   * An empty commit (empty or spaces only, on Enter or blur) then calls it once and never
   * `onCommitMm`; without it, an empty commit is a rejected entry.
   */
  onClear?: (() => CommitOutcome) | undefined
  /**
   * An explanation of the accepted value from the field's owner, such as a limit
   * the owner applies. It is not a validation failure, so it never marks the
   * control invalid, and a rejected entry takes the hint slot away from it.
   */
  notice?: string
  /** A value that the field shows and that cannot be typed. The field still takes focus. */
  readOnly?: boolean
}

interface LengthEntry {
  // Read-only state.
  entryUnit: AssumedUnit
  text: string
  error: string | null
  // Callbacks.
  setText: (text: string) => void
  commit: () => void
  handleBlur: () => void
  changeUnit: (next: string) => void
  pressUnit: () => void
}

// The unit the user picked and the unit system it was picked under.
interface UnitChoice {
  system: UnitSystem
  unit: AssumedUnit
}

// The entry unit follows the project's unit system: a unit the user picked holds only while
// the system it was picked under stays current, otherwise the system's default unit applies.
function useUnitChoice(system: UnitSystem) {
  const [choice, setChoice] = useState<UnitChoice>({ system, unit: DEFAULT_ENTRY_UNIT[system] })
  return {
    entryUnit: choice.system === system ? choice.unit : DEFAULT_ENTRY_UNIT[system],
    outdated: choice.system !== system,
    pickUnit: (unit: AssumedUnit) => setChoice({ system, unit }),
    adoptSystemDefault: () => setChoice({ system, unit: DEFAULT_ENTRY_UNIT[system] }),
  }
}

interface CommitSinks extends Pick<LengthFieldProps, 'onCommitMm' | 'onClear'> {
  setError: (message: string | null) => void
}

// A refused or failed commit keeps the text, and the field says why so the user isn't left
// guessing.
function showOutcome(commit: () => CommitOutcome, setError: CommitSinks['setError']): void {
  setError(commitRefusal(commit))
}

// Parses the text in the selected unit and dispatches it. An empty entry clears the value when the
// owner offers a clear action, and an entry that cannot be read dispatches nothing.
function commitText(text: string, entryUnit: AssumedUnit, sinks: CommitSinks): void {
  const { onClear, onCommitMm, setError } = sinks
  if (onClear && text.trim() === '') {
    showOutcome(onClear, setError)
    return
  }
  let mm: number
  try {
    mm = parseLength(text, { assumeUnit: entryUnit })
  } catch {
    setError(UNREADABLE_ENTRY_MESSAGE)
    return
  }
  showOutcome(() => onCommitMm(mm), setError)
}

// Re-express the current text in millimetres, falling back to the committed value
// when the entry cannot be parsed so a unit switch never loses the field.
function currentMm(
  text: string,
  entryUnit: AssumedUnit,
  fallbackMm: number | undefined,
): number | undefined {
  try {
    return parseLength(text, { assumeUnit: entryUnit })
  } catch {
    return fallbackMm
  }
}

// A refused commit leaves the entry as typed, so the text stays until the user changes it.
function settledUnlessRefused(outcome: CommitOutcome, settle: () => void): CommitOutcome {
  if (rejectionMessage(outcome) === null) settle()
  return outcome
}

// Holds the editable text. Whenever the value changes and no uncommitted edit is pending (after an
// undo, an edit elsewhere, or a commit from this field), the text shows the new value in the
// selected entry unit. A field that turns read-only shows its value and drops the edit.
function entryText(mm: number | undefined, unit: AssumedUnit): string {
  return mm === undefined ? '' : formatEntryMagnitude(mm, unit)
}

function useEntryText(
  { valueMm, onCommitMm, onClear, readOnly }: LengthFieldProps,
  entryUnit: AssumedUnit,
) {
  const [text, setText] = useState(() => entryText(valueMm, entryUnit))
  const [edited, setEdited] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [seenMm, setSeenMm] = useState(valueMm)
  const showValue = (mm: number | undefined, unit: AssumedUnit): void => {
    setText(entryText(mm, unit))
    setError(null)
    setEdited(false)
  }
  const valueChanged = seenMm !== valueMm
  if (valueChanged) setSeenMm(valueMm)
  const turnedReadOnly = useTurnedReadOnly(readOnly)
  if (turnedReadOnly || (valueChanged && !edited)) showValue(valueMm, entryUnit)
  const settle = (): void => setEdited(false)
  const sinks: CommitSinks = {
    onCommitMm: (mm) => settledUnlessRefused(onCommitMm(mm), settle),
    onClear:
      onClear && (() => settledUnlessRefused(onClear(), () => showValue(valueMm, entryUnit))),
    setError,
  }
  return {
    text,
    edited,
    error,
    showValue,
    settle,
    typeText: (typed: string) => {
      setText(typed)
      setEdited(true)
    },
    commit: (): void => {
      if (!readOnly) commitText(text, entryUnit, sinks)
    },
  }
}

// Drives the editable text and selected entry unit. Pressing a unit button steals
// focus from the input; the switching flag turns that blur into a re-express rather
// than a commit, so a unit switch never dispatches a resize.
function useLengthEntry(props: LengthFieldProps): LengthEntry {
  const { valueMm, preferences } = props
  const { system } = preferences
  const switchingUnit = useRef(false)
  const { entryUnit, outdated, pickUnit, adoptSystemDefault } = useUnitChoice(system)
  const { text, edited, error, showValue, settle, typeText, commit } = useEntryText(
    props,
    entryUnit,
  )
  if (outdated) {
    // The project switched unit systems, so the picked unit no longer applies.
    adoptSystemDefault()
    showValue(valueMm, entryUnit)
  }

  function changeUnit(next: string): void {
    // Ignore an unrecognised option so a stray value never formats with a bad unit.
    if (!ENTRY_UNITS[system].includes(next as AssumedUnit)) return
    const nextUnit = next as AssumedUnit
    showValue(currentMm(text, entryUnit, valueMm), nextUnit)
    pickUnit(nextUnit)
    switchingUnit.current = false
  }

  return {
    entryUnit,
    text,
    error,
    setText: typeText,
    commit,
    handleBlur: () => {
      if (!switchingUnit.current) {
        if (edited) commit()
        settle()
      }
    },
    changeUnit,
    pressUnit: () => {
      switchingUnit.current = true
    },
  }
}

/**
 * A unit-aware length input whose entry unit is user-selectable via a segmented
 * picker, decoupled from how values are displayed elsewhere. The text holds a bare
 * magnitude in the chosen entry unit; an unparseable entry dispatches nothing and
 * keeps its text. Shared by the opening, furniture, wall, and room inspectors and the site
 * panel's ground level field. The text follows `valueMm` unless it holds an uncommitted edit.
 */
export function LengthField(props: LengthFieldProps): ReactElement {
  const { inputId, label, preferences, notice, readOnly } = props
  const entry = useLengthEntry(props)

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
    // An Enter inside a text composition belongs to the input method.
    if (event.key === 'Enter' && !isComposingKey(event)) entry.commit()
  }

  return (
    <div className="length-field">
      {/* A rejection wins the hint slot while it lasts, because an entry the field
          cannot use is more urgent than an explanation of one it can. Only the
          rejection marks the control invalid; a noticed value is still accepted. */}
      <Field htmlFor={inputId} label={label} hint={entry.error ?? notice}>
        <input
          id={inputId}
          type="text"
          value={entry.text}
          readOnly={readOnly}
          aria-invalid={entry.error ? 'true' : undefined}
          onChange={(event) => entry.setText(event.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={entry.handleBlur}
        />
      </Field>
      <UnitPicker
        label={label}
        system={preferences.system}
        entryUnit={entry.entryUnit}
        onSelect={entry.changeUnit}
        onPress={entry.pressUnit}
      />
    </div>
  )
}

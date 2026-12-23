import { useRef, useState, type InputHTMLAttributes, type RefObject } from 'react'
import { formatEntryMagnitude, parseLength, type AssumedUnit, type UnitSystem } from '../../core'
import { isComposingKey } from '../design-system'
import { useTurnedReadOnly } from '../elements/use-turned-read-only'
import { DEFAULT_ENTRY_UNIT } from './default-entry-unit'
import { commitRefusal, rejectionMessage, type CommitOutcome } from './rejection-message'
import {
  useLiveEntry,
  type EntryReading,
  type LiveEntry,
  type LiveEntryEdit,
} from './use-live-entry'

// parseLength throws for unparseable text, so the field says what it accepts.
const UNREADABLE_ENTRY_MESSAGE = 'Enter a number, or a length such as 2.4 m or 8 ft 6 in.'

// The selectable entry units per system, in display order. The value and label
// are both the unit string so the picker reads as plain "m / cm / mm".
export const ENTRY_UNITS: Record<UnitSystem, readonly AssumedUnit[]> = {
  metric: ['m', 'cm', 'mm'],
  imperial: ['ft', 'in'],
}

interface LengthEntry {
  // Read-only state.
  entryUnit: AssumedUnit
  text: string
  error: string | null
  errorRole: LiveEntry['errorRole']
  // Callbacks.
  inputHandlers: InputHTMLAttributes<HTMLInputElement>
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

interface LengthActions {
  onCommitMm: (mm: number) => CommitOutcome
  onClear?: (() => CommitOutcome) | undefined
  liveEdit?: LiveEntryEdit | undefined
  readOnly?: boolean | undefined
}

interface CommitSinks extends LengthActions {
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

function readLength(text: string, entryUnit: AssumedUnit): EntryReading {
  try {
    return { value: parseLength(text, { assumeUnit: entryUnit }) }
  } catch {
    return { problem: UNREADABLE_ENTRY_MESSAGE, halfTyped: true }
  }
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

function entryText(mm: number | undefined, unit: AssumedUnit): string {
  return mm === undefined ? '' : formatEntryMagnitude(mm, unit)
}

// Holds the editable text. Whenever the value changes and no uncommitted edit is pending (after an
// undo, an edit elsewhere, or a commit from this field), the text shows the new value in the
// selected entry unit. A field that turns read-only shows its value and drops the edit.
function useEntryText(
  valueMm: number | undefined,
  entryUnit: AssumedUnit,
  { onCommitMm, onClear, readOnly }: LengthActions,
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
  return {
    text,
    edited,
    error,
    // The text is rounded, so the shown text stands for the value and not for the number it reads as.
    showsValue: valueMm !== undefined && text.trim() === entryText(valueMm, entryUnit),
    readOnly,
    setError,
    showValue,
    showStored: () => showValue(valueMm, entryUnit),
    settle: () => setEdited(false),
    typeText: (typed: string) => {
      setText(typed)
      setEdited(true)
    },
    commitMm: (mm: number) => settledUnlessRefused(onCommitMm(mm), () => setEdited(false)),
    clearValue:
      onClear && (() => settledUnlessRefused(onClear(), () => showValue(valueMm, entryUnit))),
  }
}

// The editable text in the selected entry unit.
function useTextInUnit(system: UnitSystem, valueMm: number | undefined, actions: LengthActions) {
  const { entryUnit, outdated, pickUnit, adoptSystemDefault } = useUnitChoice(system)
  const entry = useEntryText(valueMm, entryUnit, actions)
  const { showValue } = entry
  if (outdated) {
    // The project switched unit systems, so the picked unit no longer applies.
    adoptSystemDefault()
    showValue(valueMm, entryUnit)
  }
  return { ...entry, entryUnit, pickUnit }
}

type TextInUnit = ReturnType<typeof useTextInUnit>

function useLiveLengthEntry(
  valueMm: number | undefined,
  entry: TextInUnit,
  { liveEdit, onCommitMm }: LengthActions,
): LiveEntry {
  return useLiveEntry({
    liveEdit,
    storedValue: valueMm,
    storedText: entryText(valueMm, entry.entryUnit),
    draft: entry,
    read: (text) => readLength(text, entry.entryUnit),
    send: onCommitMm,
  })
}

// The handlers of a field that commits its entry on Enter and on blur.
function committingHandlers(
  entry: TextInUnit,
  switchingUnit: RefObject<boolean>,
): LengthEntry['inputHandlers'] {
  const { text, entryUnit, edited, setError, settle, typeText, commitMm, clearValue } = entry
  const commit = (): void => {
    if (entry.readOnly) return
    if (entry.showsValue) entry.showStored()
    else commitText(text, entryUnit, { onCommitMm: commitMm, onClear: clearValue, setError })
  }
  return {
    onChange: (event) => typeText(event.currentTarget.value),
    onKeyDown: (event) => {
      // An Enter inside a text composition belongs to the input method.
      if (event.key === 'Enter' && !isComposingKey(event)) commit()
    },
    onBlur: () => {
      if (!switchingUnit.current) {
        if (edited) commit()
        settle()
      }
    },
  }
}

// Drives the editable text and selected entry unit. Pressing a unit button steals
// focus from the input; the switching flag turns that blur into a re-express rather
// than a commit, so a unit switch never dispatches a resize. In a live field the value
// is applied already, so the press ends the edit like any other blur.
export function useLengthEntry(
  system: UnitSystem,
  valueMm: number | undefined,
  actions: LengthActions,
): LengthEntry {
  const switchingUnit = useRef(false)
  const entry = useTextInUnit(system, valueMm, actions)
  const live = useLiveLengthEntry(valueMm, entry, actions)
  const { entryUnit, text, error, showsValue, showValue, pickUnit } = entry
  const isLive = actions.liveEdit !== undefined

  function changeUnit(next: string): void {
    // Ignore an unrecognised option so a stray value never formats with a bad unit.
    if (!ENTRY_UNITS[system].includes(next as AssumedUnit)) return
    const nextUnit = next as AssumedUnit
    // A touch on a unit button can leave the focus in the input, so no blur has ended the edit.
    if (isLive) live.leave()
    showValue(isLive || showsValue ? valueMm : currentMm(text, entryUnit, valueMm), nextUnit)
    pickUnit(nextUnit)
    switchingUnit.current = false
  }

  return {
    entryUnit,
    text,
    error,
    errorRole: live.errorRole,
    inputHandlers: live.inputHandlers ?? committingHandlers(entry, switchingUnit),
    changeUnit,
    pressUnit: () => {
      switchingUnit.current = !isLive
    },
  }
}

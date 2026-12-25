import { useState, type InputHTMLAttributes } from 'react'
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

function readableMm(text: string, entryUnit: AssumedUnit): number | undefined {
  const reading = readLength(text, entryUnit)
  return 'value' in reading ? reading.value : undefined
}

// A refused commit leaves the entry as typed, so the text stays until the user changes it.
function settledUnlessRefused(outcome: CommitOutcome, settle: () => void): CommitOutcome {
  if (rejectionMessage(outcome) === null) settle()
  return outcome
}

function entryText(mm: number | undefined, unit: AssumedUnit): string {
  return mm === undefined ? '' : formatEntryMagnitude(mm, unit)
}

// The text of the field. A unit change writes a typed length again in the new unit, which can round
// it, so the exact length stands beside that text until the text changes or is applied.
interface HeldText {
  text: string
  exactMm?: number
}

// Holds the text, whether it is an edit that has not ended, and the error that stands under it.
function useEntryDraft(firstText: string) {
  const [held, setHeld] = useState<HeldText>({ text: firstText })
  const [edited, setEdited] = useState(false)
  const [error, setError] = useState<string | null>(null)
  return {
    ...held,
    edited,
    error,
    setError,
    settle: () => setEdited(false),
    showText: (text: string) => {
      setHeld({ text })
      setError(null)
      setEdited(false)
    },
    typeText: (text: string) => {
      setHeld({ text })
      setEdited(true)
    },
    rewriteLength: (mm: number, unit: AssumedUnit) =>
      setHeld({ text: entryText(mm, unit), exactMm: mm }),
    settleApplied: () => {
      setHeld({ text: held.text })
      setEdited(false)
    },
  }
}

// Holds the editable text. Whenever the value changes and no uncommitted edit is pending (after an
// undo, an edit elsewhere, or a commit from this field), the text shows the new value in the
// selected entry unit. A field that turns read-only shows its value and drops the edit.
function useEntryText(
  valueMm: number | undefined,
  entryUnit: AssumedUnit,
  { onCommitMm, onClear, readOnly }: LengthActions,
) {
  const draft = useEntryDraft(entryText(valueMm, entryUnit))
  const [seenMm, setSeenMm] = useState(valueMm)
  const showValue = (mm: number | undefined, unit: AssumedUnit): void =>
    draft.showText(entryText(mm, unit))
  const showStored = (): void => showValue(valueMm, entryUnit)
  const valueChanged = seenMm !== valueMm
  if (valueChanged) setSeenMm(valueMm)
  const turnedReadOnly = useTurnedReadOnly(readOnly)
  if (turnedReadOnly || (valueChanged && !draft.edited)) showStored()
  const showsValue = valueMm !== undefined && draft.text.trim() === entryText(valueMm, entryUnit)
  return {
    ...draft,
    valueMm,
    // The text is rounded, so the shown text stands for the value and not for the number it reads as.
    exactMm: draft.exactMm ?? (showsValue ? valueMm : undefined),
    readOnly,
    showValue,
    showStored,
    commitMm: (mm: number) => settledUnlessRefused(onCommitMm(mm), draft.settleApplied),
    clearValue: onClear && (() => settledUnlessRefused(onClear(), showStored)),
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
function committingHandlers(entry: TextInUnit): LengthEntry['inputHandlers'] {
  const { text, entryUnit, edited, exactMm, setError, settle, commitMm, clearValue } = entry
  const commit = (): void => {
    if (entry.readOnly) return
    if (exactMm === undefined)
      commitText(text, entryUnit, { onCommitMm: commitMm, onClear: clearValue, setError })
    else if (exactMm === entry.valueMm) entry.showStored()
    else showOutcome(() => commitMm(exactMm), setError)
  }
  return {
    onChange: (event) => entry.typeText(event.currentTarget.value),
    onKeyDown: (event) => {
      // An Enter inside a text composition belongs to the input method.
      if (event.key === 'Enter' && !isComposingKey(event)) commit()
    },
    onBlur: () => {
      if (edited) commit()
      settle()
    },
  }
}

// Shows the entry in another unit. A typed length stays an edit that is not applied yet, and so does
// an emptied field that its owner can clear. Text that cannot be read gives way to the stored value.
function rewriteInUnit(entry: TextInUnit, unit: AssumedUnit): void {
  const { text, valueMm } = entry
  if (entry.clearValue && text.trim() === '') return
  const mm = entry.exactMm ?? readableMm(text, entry.entryUnit)
  if (mm === undefined || mm === valueMm) entry.showValue(valueMm, unit)
  else entry.rewriteLength(mm, unit)
}

// Drives the editable text and selected entry unit. A unit change sends nothing. In a live field the
// value is applied already, so the change ends the edit like a blur.
export function useLengthEntry(
  system: UnitSystem,
  valueMm: number | undefined,
  actions: LengthActions,
): LengthEntry {
  const entry = useTextInUnit(system, valueMm, actions)
  const live = useLiveLengthEntry(valueMm, entry, actions)

  function changeUnit(next: string): void {
    // Ignore an unrecognised option so a stray value never formats with a bad unit.
    if (!ENTRY_UNITS[system].includes(next as AssumedUnit)) return
    const nextUnit = next as AssumedUnit
    if (actions.liveEdit) {
      // A touch on a unit button can leave the focus in the input, so no blur has ended the edit.
      live.leave()
      entry.showValue(valueMm, nextUnit)
    } else rewriteInUnit(entry, nextUnit)
    entry.pickUnit(nextUnit)
  }

  return {
    entryUnit: entry.entryUnit,
    text: entry.text,
    error: entry.error,
    errorRole: live.errorRole,
    inputHandlers: live.inputHandlers ?? committingHandlers(entry),
    changeUnit,
  }
}

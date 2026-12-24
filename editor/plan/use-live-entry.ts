import { useEffect, useRef, useState, type InputHTMLAttributes } from 'react'
import { isComposingKey } from '../design-system'
import { commitRefusal, type CommitOutcome } from './rejection-message'
import type { LiveEdit } from './use-live-edit'

/** How long typing rests before the value that stands is applied. */
export const LIVE_ENTRY_PAUSE_MS = 300

// An owner can work a value out from other numbers, such as the difference of two elevations, and
// give it back off in its last digits. A field holds a length, an angle, or a pitch, so this bounds
// rounding only and is no length tolerance.
const READ_BACK_ROUNDING = 1e-9

/** How a live field ends the edit that takes its values. */
export type LiveEntryEdit = Pick<LiveEdit, 'commit' | 'cancel'>

/** The value of a text, or why it has none. A half-typed text is no mistake until the edit ends. */
export type EntryReading = { value: number } | { problem: string; halfTyped: boolean }

/** The text of a field, and the error that stands under it. */
export interface EntryDraft {
  text: string
  /** Whether the text holds an edit that has not ended. */
  edited: boolean
  error: string | null
  setError: (message: string | null) => void
  typeText: (text: string) => void
  /** Ends the edit and keeps the text. */
  settle: () => void
  /** Ends the edit and shows the stored value. */
  showStored: () => void
}

export interface LiveEntryOptions {
  /** Absent for a field that applies its value only when the edit ends. */
  liveEdit: LiveEntryEdit | undefined
  storedValue: number | undefined
  /** The text of the stored value, which can be rounded. */
  storedText: string
  draft: EntryDraft
  read: (text: string) => EntryReading
  send: (value: number) => CommitOutcome
}

type ErrorRole = 'status' | 'alert'

export interface LiveEntry {
  /** Takes the place of the field's own handlers. Absent for a field that is not live. */
  inputHandlers: InputHTMLAttributes<HTMLInputElement> | undefined
  /** Ends the edit as a blur does. */
  leave: () => void
  /** How a screen reader hears the error: at the next chance, or at once. Absent for no error. */
  errorRole: ErrorRole | undefined
}

/** Runs `onPause` once the text has stood for the pause, unless the entry stops waiting. */
function usePause(waiting: boolean, text: string, onPause: () => void): void {
  const onPauseRef = useRef(onPause)
  onPauseRef.current = onPause
  useEffect(() => {
    if (!waiting) return undefined
    const timer = setTimeout(() => onPauseRef.current(), LIVE_ENTRY_PAUSE_MS)
    return () => clearTimeout(timer)
  }, [waiting, text])
}

/** The value that the field last sent, and the refusal it got. */
interface SentValue {
  value: number
  refusal: string | null
}

/** Whether the stored value is the one sent, within the rounding of working it out. */
function readsBackAs(stored: number | undefined, sent: number | undefined): boolean {
  if (stored === undefined || sent === undefined) return stored === sent
  return Math.abs(stored - sent) <= READ_BACK_ROUNDING
}

/** A stored value and the text that shows it. */
interface ShownValue {
  value: number | undefined
  text: string
}

/**
 * The value last sent, and the value from before the edit. A stored value that turns into another
 * one was written elsewhere: that ends the refusal under the field, the value last sent no longer
 * counts as sent, and the edit goes on from the new value.
 */
function useEditValues({ liveEdit, storedValue, storedText, draft }: LiveEntryOptions) {
  const stored: ShownValue = { value: storedValue, text: storedText }
  const [sent, setSent] = useState<SentValue>()
  const [first, setFirst] = useState(stored)
  const [seenValue, setSeenValue] = useState(storedValue)
  if (seenValue !== storedValue) {
    setSeenValue(storedValue)
    if (!readsBackAs(storedValue, sent?.value)) {
      setSent(undefined)
      setFirst(stored)
    }
    if (liveEdit) draft.setError(null)
  }
  return { sent, setSent, first, startFromStored: () => setFirst(stored) }
}

/** The text of the value from before the edit stands for that value, not for its rounded number. */
function readExactly(
  text: string,
  first: ShownValue,
  read: LiveEntryOptions['read'],
): EntryReading {
  const { value } = first
  return value !== undefined && text.trim() === first.text ? { value } : read(text)
}

/** Reads the text and sends its value. Each reader returns what stands against the text, if any. */
function useEntrySending(options: LiveEntryOptions) {
  const { draft, read, send, storedValue } = options
  const { sent, setSent, first, startFromStored } = useEditValues(options)
  // The text has changed since it was last read.
  const [heldBack, setHeldBack] = useState(false)

  function sendValue(value: number): string | null {
    const refusal = commitRefusal(() => send(value))
    setSent({ value, refusal })
    return refusal
  }

  function sendIfNew(value: number): string | null {
    const isNew = heldBack && value !== sent?.value
    return isNew ? sendValue(value) : (sent?.refusal ?? null)
  }

  function readWith(sendReading: (value: number) => string | null): string | null {
    setHeldBack(false)
    const reading = readExactly(draft.text, first, read)
    if ('problem' in reading) return reading.problem
    return reading.value === storedValue ? null : sendReading(reading.value)
  }

  function holdBack(): void {
    if (!draft.edited) startFromStored()
    setHeldBack(true)
  }

  function isHalfTyped(): boolean {
    const reading = readExactly(draft.text, first, read)
    return 'problem' in reading && reading.halfTyped
  }

  return {
    heldBack: heldBack && draft.edited,
    holdBack,
    isHalfTyped,
    readOnce: () => readWith(sendIfNew),
    // A refused value goes out again on request, because another field may have made room for it.
    readOnRequest: () => readWith(draft.error === null ? sendIfNew : sendValue),
    forgetSent: () => setSent(undefined),
  }
}

/** The steps that a key, a blur, or a pause takes through one live edit. */
function useLiveSteps(options: LiveEntryOptions) {
  const { liveEdit, draft } = options
  const sending = useEntrySending(options)
  const [errorRole, setErrorRole] = useState<ErrorRole>('status')
  const isUntouched = !draft.edited && draft.error === null

  function showError(error: string | null, role: ErrorRole): void {
    draft.setError(error)
    setErrorRole(role)
  }

  function endWith(error: string | null): void {
    sending.forgetSent()
    if (error === null) draft.showStored()
    else draft.settle()
    showError(error, 'status')
  }

  function leave(): void {
    if (!draft.edited) return
    const error = sending.readOnce()
    liveEdit?.commit()
    endWith(error)
  }

  function enter(): void {
    if (isUntouched) return
    const error = sending.readOnRequest()
    if (error !== null) return showError(error, 'alert')
    liveEdit?.commit()
    endWith(null)
  }

  function escape(): void {
    if (isUntouched) return
    liveEdit?.cancel()
    endWith(null)
  }

  function applyAfterPause(): void {
    if (!sending.isHalfTyped()) showError(sending.readOnce(), 'status')
  }

  return { sending, errorRole, leave, enter, escape, applyAfterPause }
}

/**
 * A text field whose value is applied while it is typed: the value that stands after a pause goes
 * out, and Enter, a blur, or Escape ends the edit. The field keeps its own text and error, and a
 * field without a live edit keeps its own handlers too.
 */
export function useLiveEntry(options: LiveEntryOptions): LiveEntry {
  const { liveEdit, draft } = options
  const { sending, errorRole, leave, enter, escape, applyAfterPause } = useLiveSteps(options)
  const [composing, setComposing] = useState(false)
  usePause(sending.heldBack && !composing, draft.text, applyAfterPause)

  const inputHandlers: LiveEntry['inputHandlers'] = {
    onChange: (event) => {
      draft.typeText(event.currentTarget.value)
      sending.holdBack()
    },
    onCompositionStart: () => setComposing(true),
    onCompositionEnd: () => setComposing(false),
    onKeyDown: (event) => {
      // A key inside a text composition belongs to the input method.
      if (isComposingKey(event)) return
      if (event.key === 'Enter') enter()
      if (event.key === 'Escape') escape()
    },
    onBlur: leave,
  }
  return {
    inputHandlers: liveEdit && inputHandlers,
    leave,
    errorRole: liveEdit && draft.error !== null ? errorRole : undefined,
  }
}

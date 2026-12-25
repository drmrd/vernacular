import { useState } from 'react'
import { formatEntryMagnitude, type AssumedUnit } from '../../core'

export function entryText(mm: number | undefined, unit: AssumedUnit): string {
  return mm === undefined ? '' : formatEntryMagnitude(mm, unit)
}

// The text of the field. A unit change writes a typed length again in the new unit, which can round
// it, so the exact length stands beside that text until the text changes or is applied.
interface HeldText {
  text: string
  exactMm?: number
}

// Holds the text, whether it is an edit that has not ended, and the error that stands under it.
export function useLengthDraft(firstText: string) {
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

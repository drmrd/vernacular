import { useState } from 'react'

/**
 * Editable text that follows the text shown for a stored value. A change to the shown text
 * replaces the typed text unless an edit is pending, so an undo, a commit from elsewhere, or a
 * unit change shows at once while a half-typed value survives a re-render. `followCount` counts the
 * times the text took a new shown value. It is a change signal that callers compare with the last
 * count they saw.
 */
export function useFollowingText(shown: string) {
  const [text, setText] = useState(shown)
  const [edited, setEdited] = useState(false)
  const [seenShown, setSeenShown] = useState(shown)
  const [followCount, setFollowCount] = useState(0)
  if (seenShown !== shown) {
    setSeenShown(shown)
    if (!edited) {
      setText(shown)
      setFollowCount(followCount + 1)
    }
  }
  return {
    text,
    edited,
    followCount,
    typeText: (typed: string) => {
      setText(typed)
      setEdited(true)
    },
    settle: () => setEdited(false),
    /** Shows a text and ends the edit, so the next shown value replaces it. */
    settleOn: (settled: string) => {
      setText(settled)
      setEdited(false)
    },
  }
}

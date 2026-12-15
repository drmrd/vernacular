import { useState } from 'react'

/**
 * Editable text that follows the text shown for a stored value. A change to the shown text
 * replaces the typed text unless an edit is pending, so an undo, a commit from elsewhere, or a
 * unit change shows at once while a half-typed value survives a re-render.
 */
export function useFollowingText(shown: string) {
  const [text, setText] = useState(shown)
  const [edited, setEdited] = useState(false)
  const [seenShown, setSeenShown] = useState(shown)
  if (seenShown !== shown) {
    setSeenShown(shown)
    if (!edited) setText(shown)
  }
  return {
    text,
    edited,
    typeText: (typed: string) => {
      setText(typed)
      setEdited(true)
    },
    settle: () => setEdited(false),
  }
}

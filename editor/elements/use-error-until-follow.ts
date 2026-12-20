import { useState } from 'react'

/**
 * The error of a text field, or null. It stands until the field sets another one or the text follows
 * a new shown value, which replaces the refused text. `followCount` is the count that
 * `useFollowingText` gives for that text.
 */
export function useErrorUntilFollow(followCount: number) {
  const [error, setError] = useState<string | null>(null)
  const [seenFollowCount, setSeenFollowCount] = useState(followCount)
  if (seenFollowCount !== followCount) {
    setSeenFollowCount(followCount)
    setError(null)
  }
  return [error, setError] as const
}

import { useState } from 'react'

/** True in the render in which a field turns read-only, when it has to drop what is typed in it. */
export function useTurnedReadOnly(readOnly = false): boolean {
  const [seenReadOnly, setSeenReadOnly] = useState(readOnly)
  if (seenReadOnly !== readOnly) setSeenReadOnly(readOnly)
  return readOnly && !seenReadOnly
}

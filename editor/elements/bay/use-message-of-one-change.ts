import { useState } from 'react'
import { sameRecords } from '../use-press-refusal'

// A message stands for one change of the records it is about, the one that the press makes. The next
// change of any of them, undo and redo included, ends it.
export function useMessageOfOneChange(records: readonly unknown[]) {
  const [seen, setSeen] = useState({ records, changes: 0 })
  if (!sameRecords(seen.records, records)) {
    setSeen({ records, changes: seen.changes + 1 })
  }
  const [said, setSaid] = useState({ message: '', changes: 0 })
  return {
    message: said.changes === seen.changes ? said.message : '',
    say: (message: string) => setSaid({ message, changes: seen.changes + 1 }),
  }
}

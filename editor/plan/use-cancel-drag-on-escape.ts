import { useEffect } from 'react'
import type { DragTransaction } from './drag-transaction'

const ESCAPE_KEY = 'Escape'

/** Escape ends the drag and gives back the document as it was at the press. */
export function useCancelDragOnEscape(
  transaction: DragTransaction | undefined,
  letGo: () => void,
): void {
  useEffect(() => {
    if (transaction === undefined) return undefined
    const listener = (event: KeyboardEvent): void => {
      if (event.key !== ESCAPE_KEY) return
      transaction.cancel()
      letGo()
    }
    window.addEventListener('keydown', listener, true)
    return () => window.removeEventListener('keydown', listener, true)
  }, [transaction, letGo])
}

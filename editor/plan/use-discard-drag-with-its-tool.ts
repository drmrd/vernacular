import { useEffect, useRef } from 'react'
import type { ToolId } from '../tools/active-tool-context'
import type { DragTransaction } from './drag-transaction'

/** What a drag belongs to: a change of either ends it. */
export interface DragScope {
  tool?: ToolId
  activeFloorId?: string | null
}

/**
 * Discards the drag in progress when its tool is put away, the active floor changes, or the plan
 * unmounts.
 */
export function useDiscardDragWithItsTool(
  transaction: DragTransaction | undefined,
  letGo: () => void,
  { tool, activeFloorId }: DragScope,
): void {
  const transactionRef = useRef(transaction)
  transactionRef.current = transaction
  useEffect(() => {
    const unfinished = transactionRef.current
    if (unfinished === undefined) return
    unfinished.cancel()
    letGo()
  }, [tool, activeFloorId, letGo])
  useEffect(() => () => transactionRef.current?.cancel(), [])
}

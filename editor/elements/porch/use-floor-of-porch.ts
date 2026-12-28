import { useContext } from 'react'
import { PORCH_KIND_ID, type Porch } from '../../../core'
import { ActiveFloorContext, SelectionContext } from '../../../bridge'

export interface HostedPorch {
  readonly floorId: string
  readonly porch: Porch
}

/**
 * Makes the floor of the porch the active one and keeps the porch selected. On the active floor, or
 * without a provider of floors, it does nothing.
 */
export function useShowFloorOfPorch({ floorId, porch }: HostedPorch): () => void {
  const activeFloor = useContext(ActiveFloorContext)
  const selection = useContext(SelectionContext)
  return () => {
    if (!activeFloor || activeFloor.getActiveFloorId() === floorId) return
    activeFloor.setActiveFloorId(floorId)
    // The change of floor clears the selection, so the porch is selected after it.
    selection?.setSelection([{ kind: PORCH_KIND_ID, id: porch.id }])
  }
}

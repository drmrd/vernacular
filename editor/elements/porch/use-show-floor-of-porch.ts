import { useContext } from 'react'
import { PORCH_KIND_ID } from '../../../core'
import { ActiveFloorContext, SelectionContext } from '../../../bridge'
import type { PorchOnFloor } from './use-selected-porch'

export type PorchFloorRef = Pick<PorchOnFloor, 'floorId' | 'porch'>

/**
 * Makes the floor of the porch the active one and keeps the porch selected. On the active floor, or
 * without a provider of floors, it does nothing.
 */
export function useShowFloorOfPorch({ floorId, porch }: PorchFloorRef): () => void {
  const activeFloor = useContext(ActiveFloorContext)
  const selection = useContext(SelectionContext)
  return () => {
    if (!activeFloor || activeFloor.getActiveFloorId() === floorId) return
    activeFloor.setActiveFloorId(floorId)
    // The change of floor clears the selection, so the porch is selected after it.
    selection?.setSelection([{ kind: PORCH_KIND_ID, id: porch.id }])
  }
}

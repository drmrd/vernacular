import { useEffect } from 'react'
import { PORCH_KIND_ID, type Floor, type Porch } from '../../../core'
import {
  useActiveFloorId,
  useEditorSession,
  useSceneGraph,
  useSelectedElements,
} from '../../../bridge'
import { DEFAULT_TOOL, useActiveTool } from '../../tools/active-tool-context'

export interface PorchOnFloor {
  readonly floorId: string
  readonly floor: Floor
  readonly porch: Porch
}

/**
 * The porch of the active floor that is the whole selection. It is read from the project, because
 * the selection holds only a reference, and it keeps that of a removed porch while a transaction is
 * open.
 */
function useSelectedPorch(): PorchOnFloor | undefined {
  const session = useEditorSession()
  const floorId = useActiveFloorId()
  const [element, ...others] = useSelectedElements()
  // Subscribes to the changes of the project, which the session does not announce by itself.
  useSceneGraph()
  if (element?.kind !== PORCH_KIND_ID || others.length > 0) return undefined
  const floor = session.getProject().floors.find((candidate) => candidate.id === floorId)
  const porch = floor?.porches?.find((candidate) => candidate.id === element.id)
  return floor && porch && { floorId: floor.id, floor, porch }
}

/**
 * The selected porch that the armed tool adds to. Without one there is nothing to add to, so the
 * tool returns to Select.
 */
export function usePorchOfTool(): PorchOnFloor | undefined {
  const { setTool } = useActiveTool()
  const selected = useSelectedPorch()
  const porchIsSelected = selected !== undefined
  useEffect(() => {
    if (!porchIsSelected) setTool(DEFAULT_TOOL)
  }, [porchIsSelected, setTool])
  return selected
}

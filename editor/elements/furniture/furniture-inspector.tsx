import { FurnitureInspector as FurnitureFieldsInspector } from '../../plan/furniture-inspector'
import { furnitureInspectorKey } from '../../plan/furniture-inspector-key'
import type { ElementInspectorProps } from '../element-editor'
import { nodeForFloor } from '../selected-element'

export function FurnitureInspector({
  element,
  nodes,
  activeFloorId,
  project,
  dispatch,
}: ElementInspectorProps) {
  const node = nodeForFloor(nodes, activeFloorId)
  if (node === undefined) return null
  const floor = project.floors.find((candidate) => candidate.id === node.floorId)
  const furniture = floor?.furniture.find((piece) => piece.id === element.id)
  if (furniture === undefined) return null
  return (
    // Remount when a value that a field seeds only at mount changes (see the helper).
    <FurnitureFieldsInspector
      key={furnitureInspectorKey(furniture)}
      floorId={node.floorId}
      furniture={furniture}
      units={project.meta.units}
      dispatch={dispatch}
    />
  )
}

import { FurnitureInspector as FurnitureFieldsInspector } from '../../plan/furniture-inspector'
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
    // The key names the piece and none of its values: the fields follow those, and a remount would
    // drop the focus and the picked unit.
    <FurnitureFieldsInspector
      key={furniture.id}
      floorId={node.floorId}
      furniture={furniture}
      units={project.meta.units}
      dispatch={dispatch}
    />
  )
}

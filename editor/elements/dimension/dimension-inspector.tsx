import type { DimensionSceneNode } from '../../../core'
import { DimensionInspector as DimensionFieldsInspector } from '../../plan/dimension-inspector'
import type { ElementInspectorProps } from '../element-editor'
import { nodeForFloor } from '../selected-element'

export function DimensionInspector({
  element,
  nodes,
  activeFloorId,
  project,
  dispatch,
}: ElementInspectorProps) {
  const node = nodeForFloor(nodes, activeFloorId) as DimensionSceneNode | undefined
  if (node === undefined) return null
  return (
    // Key on the node id so the inspector remounts when the selected dimension changes.
    <DimensionFieldsInspector
      key={node.id}
      floorId={node.floorId}
      dimensionId={element.id}
      length={node.length}
      units={project.meta.units}
      dispatch={dispatch}
    />
  )
}

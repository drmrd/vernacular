import { DIMENSION_NODE_PREFIX, type DimensionSceneNode } from '../../../core'
import { DimensionInspector as DimensionFieldsInspector } from '../../plan/dimension-inspector'
import type { ElementInspectorProps } from '../element-editor'

export function DimensionInspector({ element, nodes, project, dispatch }: ElementInspectorProps) {
  const node = nodes.find((candidate) => candidate.id === DIMENSION_NODE_PREFIX + element.id) as
    | DimensionSceneNode
    | undefined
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

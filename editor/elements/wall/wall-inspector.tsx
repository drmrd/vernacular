import { preferencesForUnits, resolveSurfacePaint, type WallSceneNode } from '../../../core'
import { outdoorWallOf } from '../../plan/outdoor-wall'
import { useOutdoorFaces } from '../../plan/use-story-outdoor-faces'
import { WallFinishSection } from '../../plan/wall-finish-section'
import { WallThicknessEditor } from '../../plan/wall-thickness-editor'
import type { ElementInspectorProps } from '../element-editor'
import { nodeForFloor } from '../selected-element'

export function WallInspector({
  element,
  nodes,
  project,
  graph,
  activeFloorId,
  dispatch,
}: ElementInspectorProps) {
  const wallNode = nodeForFloor(nodes, activeFloorId) as WallSceneNode | undefined
  const faces = useOutdoorFaces(graph, wallNode?.floorId)
  if (wallNode === undefined) return null
  const preferences = preferencesForUnits(project.meta.units)
  return (
    <>
      {/* The key names the wall and not its thickness: the field follows that, and a remount
          would drop the focus and the picked unit. */}
      <WallThicknessEditor
        key={wallNode.id}
        floorId={wallNode.floorId}
        wallId={element.id}
        thickness={wallNode.thickness}
        dispatch={dispatch}
        preferences={preferences}
      />
      <WallFinishSection
        wallId={element.id}
        treatmentFor={(ref) => resolveSurfacePaint(project, ref)}
        recent={[]}
        dispatch={dispatch}
        outdoor={outdoorWallOf(wallNode, { project, graph, faces })}
      />
    </>
  )
}

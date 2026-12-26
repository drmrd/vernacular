import { preferencesForUnits, resolveSurfacePaint, type WallSceneNode } from '../../../core'
import { WallFinishSection } from '../../plan/wall-finish-section'
import { WallThicknessEditor } from '../../plan/wall-thickness-editor'
import type { ElementInspectorProps } from '../element-editor'
import { nodeForFloor } from '../selected-element'

export function WallInspector({
  element,
  nodes,
  project,
  activeFloorId,
  dispatch,
}: ElementInspectorProps) {
  const wallNode = nodeForFloor(nodes, activeFloorId) as WallSceneNode | undefined
  if (wallNode === undefined) return null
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
        preferences={preferencesForUnits(project.meta.units)}
      />
      <WallFinishSection
        wallId={element.id}
        treatmentFor={(ref) => resolveSurfacePaint(project, ref)}
        recent={[]}
        dispatch={dispatch}
      />
    </>
  )
}

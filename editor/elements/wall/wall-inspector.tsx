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
      {/* Key on the node id and thickness so the editor remounts when the selected wall
          changes or an undo restores a different thickness; the editor captures its
          initial formatted value at mount. */}
      <WallThicknessEditor
        key={`${wallNode.id}:${wallNode.thickness}`}
        floorId={wallNode.floorId}
        wallId={element.id}
        thickness={wallNode.thickness}
        dispatch={dispatch as (command: unknown) => void}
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

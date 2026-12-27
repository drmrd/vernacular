import { useMemo } from 'react'
import {
  outdoorExtentOf,
  outdoorFaces,
  pathLength,
  preferencesForUnits,
  resolveSurfacePaint,
  type OutdoorFace,
  type SceneGraph,
  type UnitPreferences,
  type WallSceneNode,
} from '../../../core'
import type { OutdoorWall } from '../../plan/outdoor-wall'
import { WallFinishSection } from '../../plan/wall-finish-section'
import { WallThicknessEditor } from '../../plan/wall-thickness-editor'
import type { ElementInspectorProps } from '../element-editor'
import { nodeForFloor } from '../selected-element'

/** The outdoor faces of a story, kept until its plan changes, because a live field renders the
 *  inspector at each key. */
function useOutdoorFaces(graph: SceneGraph, floorId: string | undefined): readonly OutdoorFace[] {
  const geometry = graph.planGeometry?.find((candidate) => candidate.floorId === floorId)
  return useMemo(() => (geometry === undefined ? [] : outdoorFaces(geometry)), [geometry])
}

function outdoorWallOf(
  { element, floorId, path }: WallSceneNode,
  faces: readonly OutdoorFace[],
  preferences: UnitPreferences,
): OutdoorWall {
  const lengthMm = pathLength(path)
  const extentOf = (side: 'left' | 'right') =>
    outdoorExtentOf(faces, { wallId: element.id, side, lengthMm })
  return { floorId, extents: { left: extentOf('left'), right: extentOf('right') }, preferences }
}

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
        outdoor={outdoorWallOf(wallNode, faces, preferences)}
      />
    </>
  )
}

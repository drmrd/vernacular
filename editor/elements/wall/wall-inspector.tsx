import { useMemo } from 'react'
import {
  outdoorExtentOf,
  outdoorFaces,
  ownCladdingCount,
  ownCladdingsOnStory,
  pathLength,
  preferencesForUnits,
  resolveSurfacePaint,
  storyExteriorOf,
  storyHasCladding,
  type OutdoorFace,
  type Project,
  type SceneGraph,
  type WallSceneNode,
} from '../../../core'
import type { OutdoorWall, StoryCladding } from '../../plan/outdoor-wall'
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

interface WallSurroundings {
  project: Readonly<Project>
  graph: SceneGraph
  /** The outdoor faces of the story of the wall. */
  faces: readonly OutdoorFace[]
}

function storyCladdingOf(
  floorId: string,
  { project, graph, faces }: WallSurroundings,
): StoryCladding {
  const { paint, floors } = project
  // The graph goes in without its plan, because the faces are derived already.
  const exterior = {
    ...storyExteriorOf({ elements: graph.elements }, floorId),
    outdoorFaces: faces,
  }
  return {
    hasCladding: storyHasCladding(paint, exterior),
    ownCladdings: ownCladdingCount(paint, exterior),
    ownCladdingRefs: ownCladdingsOnStory(paint, graph.walls, floorId),
    otherFloorIds: floors.map(({ id }) => id).filter((id) => id !== floorId),
  }
}

function outdoorWallOf(
  { element, floorId, path }: WallSceneNode,
  surroundings: WallSurroundings,
): OutdoorWall {
  const { project, faces } = surroundings
  const lengthMm = pathLength(path)
  const extentOf = (side: 'left' | 'right') =>
    outdoorExtentOf(faces, { wallId: element.id, side, lengthMm })
  return {
    floorId,
    extents: { left: extentOf('left'), right: extentOf('right') },
    preferences: preferencesForUnits(project.meta.units),
    story: storyCladdingOf(floorId, surroundings),
  }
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
        outdoor={outdoorWallOf(wallNode, { project, graph, faces })}
      />
    </>
  )
}

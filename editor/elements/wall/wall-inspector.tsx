import { useMemo } from 'react'
import {
  drawnIndoorFacesOfStory,
  effectiveWallThickness,
  gableWallsOfStory,
  preferencesForUnits,
  profileSetsThickness,
  resolveSurfacePaint,
  type OutdoorFace,
  type WallSceneNode,
} from '../../../core'
import type { IndoorWall } from '../../plan/indoor-wall'
import { outdoorWallOf } from '../../plan/outdoor-wall'
import { useOutdoorFaces } from '../../plan/use-story-outdoor-faces'
import { WallFinishSection } from '../../plan/wall-finish-section'
import { WallThicknessEditor } from '../../plan/wall-thickness-editor'
import type { ElementInspectorProps } from '../element-editor'
import { ScopeAreas } from '../scope-areas'
import { nodeForFloor } from '../selected-element'

interface WallFinishProps extends Pick<
  ElementInspectorProps,
  'element' | 'project' | 'graph' | 'dispatch'
> {
  wallNode: WallSceneNode
}

/** What the sides of the wall show toward its rooms, or undefined when it faces no room. */
function useIndoorWall(
  { element: { id: wallId }, wallNode: { floorId }, project, graph }: WallFinishProps,
  outdoorFaces: readonly OutdoorFace[],
): IndoorWall | undefined {
  const { paint } = project
  const faces = useMemo(
    () => drawnIndoorFacesOfStory(graph, floorId, paint).filter((face) => face.wallId === wallId),
    [graph, floorId, paint, wallId],
  )
  if (faces.length === 0) return undefined
  return {
    faces,
    story: { floorId, outdoorFaces, gableWalls: gableWallsOfStory(graph, floorId), paint },
    preferences: preferencesForUnits(project.meta.units),
  }
}

function WallFinish(props: WallFinishProps) {
  const { element, wallNode, project, graph, dispatch } = props
  const faces = useOutdoorFaces(graph, wallNode.floorId)
  const geometry = graph.planGeometry?.find(({ floorId }) => floorId === wallNode.floorId)
  return (
    <WallFinishSection
      wallId={element.id}
      treatmentFor={(ref) => resolveSurfacePaint(project, ref)}
      recent={[]}
      dispatch={dispatch}
      outdoor={outdoorWallOf(wallNode, { project, graph, faces })}
      indoor={useIndoorWall(props, faces)}
      areas={
        geometry && {
          regions: project.finishRegions ?? [],
          list: (shown) => <ScopeAreas {...{ ...shown, project, graph, geometry, dispatch }} />,
        }
      }
    />
  )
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
  if (wallNode === undefined) return null
  return (
    <>
      {/* The key names the wall and not its thickness: the field follows that, and a remount
          would drop the focus and the picked unit. */}
      <WallThicknessEditor
        key={wallNode.id}
        floorId={wallNode.floorId}
        wallId={element.id}
        thickness={effectiveWallThickness(wallNode)}
        fromProfile={profileSetsThickness(wallNode)}
        dispatch={dispatch}
        preferences={preferencesForUnits(project.meta.units)}
      />
      <WallFinish {...{ element, wallNode, project, graph, dispatch }} />
    </>
  )
}

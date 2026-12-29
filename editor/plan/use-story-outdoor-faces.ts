import { useMemo } from 'react'
import {
  drawnIndoorFaces,
  outdoorFaces,
  wallFaceCovers,
  wallHeight,
  type FloorPlanGeometry,
  type OutdoorFace,
  type SceneGraph,
} from '../../core'
import { useEditorSession, useProjectFinishRegions } from '../../bridge'
import type { StoryOutdoorFaces } from './wall-face-finish'

/** The outdoor faces of the story of this geometry, kept while the geometry is the same object. */
export function useStoryOutdoorFaces(
  planGeometry: FloorPlanGeometry | undefined,
): StoryOutdoorFaces | null {
  return useMemo(
    () =>
      planGeometry ? { floorId: planGeometry.floorId, faces: outdoorFaces(planGeometry) } : null,
    [planGeometry],
  )
}

const NO_FACES: readonly OutdoorFace[] = []

/** The outdoor faces of a story of the graph, kept until its plan changes, because an inspector
 *  renders at each key of a live field and after each paint choice. */
export function useOutdoorFaces(
  graph: SceneGraph,
  floorId: string | undefined,
): readonly OutdoorFace[] {
  const geometry = graph.planGeometry?.find((candidate) => candidate.floorId === floorId)
  return useStoryOutdoorFaces(geometry)?.faces ?? NO_FACES
}

/**
 * The outdoor faces of the story of this graph, with the stretches toward its rooms and the finish
 * regions over both under the current paint. A change of the paint or of the regions alone does not
 * look for the outdoor faces again.
 */
export function useStoryWallFaces({ planGeometry, walls }: SceneGraph): StoryOutdoorFaces | null {
  const geometry = planGeometry?.[0]
  const wallTopMm = Math.max(...walls.map(wallHeight))
  const regions = useProjectFinishRegions()
  const { paint } = useEditorSession().getProject()
  const outdoor = useStoryOutdoorFaces(geometry)
  return useMemo(() => {
    if (geometry === undefined || outdoor === null) return null
    const input = { geometry, wallTopMm, regions, paint }
    return {
      ...outdoor,
      indoor: drawnIndoorFaces(geometry, paint),
      areas: { input, covers: wallFaceCovers(input) },
    }
  }, [geometry, outdoor, wallTopMm, regions, paint])
}

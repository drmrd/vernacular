import { useMemo } from 'react'
import {
  drawnIndoorFaces,
  outdoorFaces,
  type FloorPlanGeometry,
  type OutdoorFace,
  type SceneGraph,
} from '../../core'
import { useEditorSession } from '../../bridge'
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
 * The outdoor faces of the story, with the stretches toward its rooms under the current paint. A
 * change of the paint alone does not look for the outdoor faces again.
 */
export function useStoryWallFaces(
  planGeometry: FloorPlanGeometry | undefined,
): StoryOutdoorFaces | null {
  const { paint } = useEditorSession().getProject()
  const outdoor = useStoryOutdoorFaces(planGeometry)
  return useMemo(
    () =>
      planGeometry && outdoor
        ? { ...outdoor, indoor: drawnIndoorFaces(planGeometry, paint) }
        : null,
    [planGeometry, outdoor, paint],
  )
}

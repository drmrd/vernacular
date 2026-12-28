import { useMemo } from 'react'
import { outdoorFaces, type FloorPlanGeometry, type OutdoorFace, type SceneGraph } from '../../core'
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

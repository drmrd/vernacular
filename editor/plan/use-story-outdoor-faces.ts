import { useMemo } from 'react'
import { outdoorFaces, type FloorPlanGeometry } from '../../core'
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

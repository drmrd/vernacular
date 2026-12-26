import { useCallback, useRef } from 'react'
import {
  chimneyPoseAgainstWall,
  wallFaceLines,
  type BayFloor,
  type ChimneyPose,
  type Point,
  type WallFaceLine,
} from '../../../core'
import { useActiveFloorId, useEditorSession } from '../../../bridge'
import { useSnapToleranceMm } from '../../plan/use-snap-tolerance'
import { useChimneyToolRotation } from './chimney-tool-rotation'
import { floorOrEmpty } from './floor-or-empty'

interface FaceLineCache {
  floor: BayFloor
  faces: readonly WallFaceLine[]
}

export interface ChimneyToolPose extends ChimneyPose {
  /** Whether a wall sets this pose, so the rotation the tool holds does not apply. */
  readonly snapped: boolean
}

export type ChimneyPoseAt = (raw: Point, bypassed: boolean) => ChimneyToolPose

/**
 * A function from a raw plan point to the pose a stack takes there: flush against the nearest wall
 * face of the active floor when snapping is on, is not bypassed, and a face lies within the snap
 * radius, else the raw point with the rotation the tool holds.
 */
export function useChimneyPose(): ChimneyPoseAt {
  const session = useEditorSession()
  const floorId = useActiveFloorId()
  const toleranceMm = useSnapToleranceMm()
  const { rotation } = useChimneyToolRotation()
  const cache = useRef<FaceLineCache | null>(null)

  const faceLines = useCallback((): readonly WallFaceLine[] => {
    const floor = floorOrEmpty(session.getProject(), floorId)
    if (cache.current?.floor !== floor) cache.current = { floor, faces: wallFaceLines(floor) }
    return cache.current.faces
  }, [session, floorId])

  return useCallback(
    (raw, bypassed) => {
      const unsnapped: ChimneyToolPose = { position: raw, rotation, snapped: false }
      if (bypassed || toleranceMm === undefined) return unsnapped
      const wallPose = chimneyPoseAgainstWall(raw, { faces: faceLines(), toleranceMm })
      return wallPose === undefined ? unsnapped : { ...wallPose, snapped: true }
    },
    [toleranceMm, faceLines, rotation],
  )
}

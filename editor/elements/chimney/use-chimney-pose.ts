import { useRef } from 'react'
import {
  chimneyPoseAgainstWall,
  wallFaceLines,
  type ChimneyPose,
  type Point,
  type WallFaceLine,
} from '../../../core'
import { useActiveFloorId, useEditorSession } from '../../../bridge'
import { useOptionalSnapPreferences } from '../../plan/snap-preferences-context'
import { useViewport } from '../../plan/viewport-context'

interface FaceLineCache {
  walls: unknown
  faces: readonly WallFaceLine[]
}

/**
 * A function from a raw plan point to the pose a stack takes there: flush against the nearest wall
 * face of the active floor when snapping is on and a face lies within the snap radius, else the raw
 * point with no turn.
 */
export function useChimneyPose(): (raw: Point) => ChimneyPose {
  const session = useEditorSession()
  const floorId = useActiveFloorId()
  const { viewport } = useViewport()
  const preferences = useOptionalSnapPreferences()
  const cache = useRef<FaceLineCache | null>(null)

  function faceLines(): readonly WallFaceLine[] {
    const walls = session.getProject().floors.find((floor) => floor.id === floorId)?.walls ?? []
    if (cache.current?.walls !== walls) cache.current = { walls, faces: wallFaceLines(walls) }
    return cache.current.faces
  }

  return (raw) => {
    const unsnapped: ChimneyPose = { position: raw, rotation: 0 }
    if (!preferences.enabled) return unsnapped
    const toleranceMm = preferences.pixelRadius / viewport.scale
    return chimneyPoseAgainstWall(raw, { faces: faceLines(), toleranceMm }) ?? unsnapped
  }
}

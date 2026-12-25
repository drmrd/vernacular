import { useMemo } from 'react'
import type { RoomSceneNode } from '../../core'
import { useProjectPaint } from '../../bridge'
import { roomFillColors } from './room-fill-colors'

/** The fills of the given rooms under the project paint, the same map until either changes. */
export function useRoomFillColors(rooms: readonly RoomSceneNode[]): ReadonlyMap<string, string> {
  const paint = useProjectPaint()
  return useMemo(() => roomFillColors(paint, rooms), [paint, rooms])
}

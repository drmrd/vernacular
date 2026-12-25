import {
  roomSurfaceRef,
  shownSurfaceKey,
  surfaceTintHex,
  type PaintMap,
  type RoomSceneNode,
} from '../../core'

/** The hex each room is filled with, by room id. A room that shows no floor finish has no entry. */
export function roomFillColors(
  paint: PaintMap | undefined,
  rooms: readonly RoomSceneNode[],
): ReadonlyMap<string, string> {
  const colors = new Map<string, string>()
  for (const room of rooms) {
    const treatment = paint?.[shownSurfaceKey(paint, roomSurfaceRef('room-floor', room))]
    if (treatment !== undefined) {
      colors.set(room.id, surfaceTintHex(treatment))
    }
  }
  return colors
}

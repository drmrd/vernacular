import type { Point, RoomSceneNode } from '../../core'

/**
 * The closed rings that fill a room on the plan. A room that a stack cuts is the floor
 * that is left: each piece's outline followed by its holes as given. An uncut room is its
 * outline followed by its voids, wound opposite so the nonzero rule leaves them unpainted.
 */
export function roomFillRings(room: RoomSceneNode): readonly (readonly Point[])[] {
  if (room.cut !== undefined) {
    return room.cut.plan.flatMap((piece) => [piece.outline, ...piece.holes])
  }
  return [room.polygon, ...(room.holes ?? []).map((hole) => [...hole].reverse())]
}

/**
 * The closed rings a hovered room outlines. A cut room outlines the floor that is left; an
 * uncut room outlines only its outer ring, since its voids were never outlined on hover.
 */
export function roomHoverRings(room: RoomSceneNode): readonly (readonly Point[])[] {
  return room.cut === undefined ? [room.polygon] : roomFillRings(room)
}

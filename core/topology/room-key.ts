import type { Room } from './rooms'

/** Namespace prefix that distinguishes a room id from its stable key. */
export const ROOM_ID_PREFIX = 'room:'

/**
 * The key under which a room's overrides are stored: the pre-sorted bounding-wall ids
 * joined with `|`. It is not the room id, which comes from the room's faces
 * (`roomIdFromFaces`) or from its record. This function does not sort; it trusts the
 * caller to supply already-sorted ids (`deriveRooms` does so via `sortedUniqueWallIds`).
 * The pipe separator keeps the key unambiguous because wall ids themselves contain `-`.
 * The key depends only on the bounding wall ids (sorted, unique), so re-derivation and
 * different insertion order yield the same key.
 */
export function roomKey(room: Pick<Room, 'wallIds'>): string {
  return room.wallIds.join('|')
}

import type { ElementRef } from '../elements/element-ref'
import type { Room } from './rooms'

/** Namespace prefix that distinguishes a room id from its stable key. */
export const ROOM_ID_PREFIX = 'room:'

/** Separator `roomKey` joins a room's bounding wall ids with. */
export const ROOM_KEY_SEPARATOR = '|'

/** The element reference that selects the room node `roomId`: the id without its namespace. */
export function roomElementOf(roomId: string): ElementRef {
  return { kind: 'room', id: roomId.slice(ROOM_ID_PREFIX.length) }
}

/** The room node id that the element reference `room` names. Inverse of `roomElementOf`. */
export function roomIdOfElement(room: ElementRef): string {
  return ROOM_ID_PREFIX + room.id
}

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
  return room.wallIds.join(ROOM_KEY_SEPARATOR)
}

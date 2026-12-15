import type { WallSide } from '../model/types'

/** Prefix of a room id derived from the wall faces that bound the room. */
export const ROOM_FACES_ID_PREFIX = 'room:faces:'

/** Prefix of a room id that comes from a stored room record. */
export const ROOM_RECORD_ID_PREFIX = 'room:record:'

/**
 * The id of a room bounded by the given wall faces. The id does not depend on
 * the order of the faces.
 */
export function roomIdFromFaces(
  faces: readonly { readonly wallId: string; readonly side: WallSide }[],
): string {
  const keys = faces.map((face) => `${face.wallId}:${face.side}`).sort()
  return ROOM_FACES_ID_PREFIX + keys.join('|')
}

/** The id of the room that a stored room record backs. */
export function roomIdFromRecord(recordId: string): string {
  return ROOM_RECORD_ID_PREFIX + recordId
}

/** The id of the room record behind a room id, or undefined when the id is not a record room id. */
export function recordIdFromRoomId(roomId: string): string | undefined {
  if (!roomId.startsWith(ROOM_RECORD_ID_PREFIX)) return undefined
  return roomId.slice(ROOM_RECORD_ID_PREFIX.length)
}

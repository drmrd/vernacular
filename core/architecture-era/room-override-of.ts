import type { Project, RoomOverride } from '../model/types'
import { ROOM_RECORD_ID_PREFIX } from '../topology/room-ids'

/**
 * The override a room carries. A record room id (`room:record:<recordId>`) reads the matching
 * entry of `project.roomRecords`; any other key reads the legacy `project.roomOverrides` entry.
 */
export function roomOverrideOf(project: Project, roomKey: string): RoomOverride | undefined {
  if (!roomKey.startsWith(ROOM_RECORD_ID_PREFIX)) return project.roomOverrides?.[roomKey]
  const recordId = roomKey.slice(ROOM_RECORD_ID_PREFIX.length)
  return project.roomRecords?.find((record) => record.id === recordId)
}

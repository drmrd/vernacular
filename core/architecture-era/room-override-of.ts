import type { Project, RoomOverride } from '../model/types'
import { recordIdFromRoomId } from '../topology/room-ids'

/**
 * The override a room carries. A record room id (`room:record:<recordId>`) reads the matching
 * entry of `project.roomRecords`; any other key reads the legacy `project.roomOverrides` entry.
 */
export function roomOverrideOf(project: Project, roomKey: string): RoomOverride | undefined {
  const recordId = recordIdFromRoomId(roomKey)
  if (recordId === undefined) return project.roomOverrides?.[roomKey]
  return project.roomRecords?.find((record) => record.id === recordId)
}

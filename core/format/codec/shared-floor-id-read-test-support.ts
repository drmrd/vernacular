import { createWall } from '../../model/factories'
import { planFileBytes } from '../../model/shared-floor-id-test-support'
import type { Floor, Project, RoomRecord } from '../../model/types'
import { deriveSceneGraph } from '../../scene/scene-graph'
import type { DecodedDocument } from './codec-types'
import { decodeDocument } from './decode-document'
import { encodeDocument } from './encode-document'

export const ROOM_SIDE_MM = 3000
/** A side of a stored room whose wall no floor of the file has. */
export const REMOVED_WALL = { wallId: 'wall-removed' }

/** The project that a reader gets from the file. Throws when the file does not open. */
export function projectRead(stored: Project): Project {
  const result = decodeDocument(planFileBytes(stored))
  if (!result.ok) throw new Error(`Expected a project: ${JSON.stringify(result.failure)}`)
  return result.value.project
}

/** What a reader gets after the project read from the file `stored` is saved over that file. */
export function savedAndReadAgain(read: Project, stored: Project): DecodedDocument {
  const result = decodeDocument(encodeDocument(read, planFileBytes(stored)).bytes)
  if (!result.ok) throw new Error(`Expected a project: ${JSON.stringify(result.failure)}`)
  return result.value
}

/** The story with four walls around one room, with wall ids that no other story has. */
export function withRoomWalls(story: Floor, prefix: string): Floor {
  const southWest = { x: 0, y: 0 }
  const southEast = { x: ROOM_SIDE_MM, y: 0 }
  const northEast = { x: ROOM_SIDE_MM, y: ROOM_SIDE_MM }
  const northWest = { x: 0, y: ROOM_SIDE_MM }
  const walls = [
    createWall(southWest, southEast, { id: `${prefix}-south` }),
    createWall(southEast, northEast, { id: `${prefix}-east` }),
    createWall(northEast, northWest, { id: `${prefix}-north` }),
    createWall(northWest, southWest, { id: `${prefix}-west` }),
  ]
  return { ...story, walls }
}

/** A named room record bounded by all walls of the story. */
export function roomOn(name: string, story: Floor): RoomRecord {
  return {
    id: `room-${name.toLowerCase()}`,
    name,
    floorId: story.id,
    boundary: story.walls.map((wall) => ({ wallId: wall.id })),
    anchor: { x: ROOM_SIDE_MM / 2, y: ROOM_SIDE_MM / 2 },
  }
}

/** The name and the ceiling height of each room that the project shows, story by story. */
export function roomsShown(project: Project) {
  return deriveSceneGraph(project).rooms.map(({ name, ceilingHeight }) => ({ name, ceilingHeight }))
}

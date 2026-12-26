import { createFurnitureInstance, placeFurniture, type ElementRef, type Project } from '../../core'
import {
  GROUND_FLOOR_ID,
  onlyRoomOn,
  twoLoopsWithoutRecords,
} from '../../core/commands/testing/room-record-fixtures'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import type { EditorSession } from '../../session'
import { createEditorSession } from '../../session/testing'
import { dropMissingElements } from './drop-missing-elements'
import { followSelectedRooms } from './room-selection-follower'
import { createSelectionStore } from './selection-store'

export const SOUTH_WALL = elementRefOf(`wall:${GROUND_FLOOR_ID}-south`)
export const EAST_WALL = elementRefOf(`wall:${GROUND_FLOOR_ID}-east`)
export const NORTH_WALL = elementRefOf(`wall:${GROUND_FLOOR_ID}-north`)

export const CHAIR = createFurnitureInstance({
  id: 'chair',
  assetRef: { scope: 'project', contentHash: 'deadbeef' },
  position: { x: 2000, y: 1500 },
  footprint: { width: 600, depth: 600 },
})
export const PLACE_CHAIR = placeFurniture(GROUND_FLOOR_ID, CHAIR)
export const CHAIR_REF = elementRefOf(`furniture:${CHAIR.id}`)

/** A selection over a session, with the two followers in the order of the selection provider. */
export function watching(project: Project = twoLoopsWithoutRecords()) {
  const session = createEditorSession(project)
  const selection = createSelectionStore()
  followSelectedRooms(session, selection)
  const stop = dropMissingElements(session, selection)
  const select = (...refs: ElementRef[]) => selection.setSelection(refs)
  return { session, selection, select, stop, selected: () => selection.getSelectedElements() }
}

export function roomIdOn(session: EditorSession, floorId: string): string {
  return onlyRoomOn(session.getProject() as Project, floorId).id
}

export function roomRefOn(session: EditorSession, floorId: string): ElementRef {
  return elementRefOf(roomIdOn(session, floorId))
}

import { vi } from 'vitest'
import { roomTarget, setRoomName, type Project } from '../../core'
import { NO_CHANGES, type ChangeSet } from '../../core/commands/change-set'
import {
  GROUND_FLOOR_ID,
  onlyRoomOn,
  twoLoopsWithoutRecords,
} from '../../core/commands/testing/room-record-fixtures'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import type { EditorSession } from '../../session'
import type { SessionChange } from '../../session/editor-session/session-change'
import { createEditorSession } from '../../session/testing'
import { createSelectionStore, type SelectionStore } from './selection-store'
import { followSelectedRooms } from './room-selection-follower'

const NEW_RECORD_ID = 'kitchen-record'

export interface FollowedRoom {
  readonly selection: SelectionStore
  /** The id of the selected room before its record was created. */
  readonly staleId: string
  /** The id the room has now that its record is created. */
  readonly currentId: string
  /** Tells the follower that the session changed, with the change sets that a test gives. */
  notify(working: ChangeSet, committed?: ChangeSet): void
  /** How many times the follower read the project or the scene graph since the last call. */
  readsSinceLastCall(): number
}

/**
 * A room that is selected and followed, whose record the session has since created, so that the
 * selection follows the room to its new id once the follower is told of a change that matters.
 * The follower hears only the changes that the test sends with `notify`.
 */
export function followedRoomWithNewRecord(): FollowedRoom {
  const session = createEditorSession(twoLoopsWithoutRecords())
  const listeners: Array<(change: SessionChange) => void> = []
  const reads = [vi.spyOn(session, 'getProject'), vi.spyOn(session, 'getSceneGraph')]
  const hearing: EditorSession = {
    ...session,
    subscribe(listener) {
      listeners.push(listener)
      return () => undefined
    },
  }
  const selection = createSelectionStore()
  followSelectedRooms(hearing, selection)
  const staleId = onlyRoomOn(session.getProject() as Project, GROUND_FLOOR_ID).id
  selection.select(elementRefOf(staleId))
  const target = roomTarget({ id: staleId, recordId: NEW_RECORD_ID })
  session.dispatch(setRoomName(target, 'Kitchen'))
  const currentId = onlyRoomOn(session.getProject() as Project, GROUND_FLOOR_ID).id
  const resetReads = (): number => {
    const count = reads.reduce((sum, spy) => sum + spy.mock.calls.length, 0)
    reads.forEach((spy) => spy.mockClear())
    return count
  }
  resetReads()
  return {
    selection,
    staleId,
    currentId,
    notify: (working, committed = NO_CHANGES) =>
      listeners.forEach((listener) => listener({ working, committed })),
    readsSinceLastCall: resetReads,
  }
}

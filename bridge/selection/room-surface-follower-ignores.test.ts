import { describe, expect, it, vi } from 'vitest'
import { roomSurfaceRef, roomTarget, setRoomName } from '../../core'
import { NO_CHANGES, type ChangeSet } from '../../core/commands/change-set'
import { LEFT_POINT, roomNodeAt } from '../../core/commands/testing/room-finish-fixtures'
import { twoLoopsWithoutRecords } from '../../core/commands/testing/room-record-fixtures'
import type { EditorSession } from '../../session'
import type { SessionChange } from '../../session/editor-session/session-change'
import { createEditorSession } from '../../session/testing'
import { followActiveRoomSurface } from './room-surface-follower'
import { createSurfaceSelectionStore } from './surface-selection-store'

/**
 * A followed room surface whose record the session has since created. The follower hears only the
 * changes that the test sends with `notify`.
 */
function followedSurfaceWithNewRecord() {
  const session = createEditorSession(twoLoopsWithoutRecords())
  const listeners: Array<(change: SessionChange) => void> = []
  const graphReads = vi.spyOn(session, 'getSceneGraph')
  const hearing: EditorSession = {
    ...session,
    subscribe(listener) {
      listeners.push(listener)
      return () => undefined
    },
  }
  const surfaces = createSurfaceSelectionStore()
  followActiveRoomSurface(hearing, surfaces)
  const wallsNow = () => roomSurfaceRef('room-walls', roomNodeAt(session.getProject(), LEFT_POINT))
  const stale = wallsNow()
  surfaces.select(stale)
  const room = roomTarget({ id: stale.roomId, recordId: 'kitchen-record' })
  session.dispatch(setRoomName(room, 'Kitchen'))
  const current = wallsNow()
  graphReads.mockClear()
  return {
    surfaces,
    stale,
    current,
    graphReads,
    notify: (working: ChangeSet) =>
      listeners.forEach((listener) => listener({ working, committed: NO_CHANGES })),
  }
}

describe('followActiveRoomSurface on a change that cannot move a room', () => {
  it.each(['paint', 'meta'] as const)(
    'does not read the scene graph after a change of only %s',
    (part) => {
      const { surfaces, stale, current, graphReads, notify } = followedSurfaceWithNewRecord()

      notify({ ...NO_CHANGES, parts: [part] })

      expect(graphReads).not.toHaveBeenCalled()
      expect(surfaces.getActiveSurface()).toBe(stale)

      // The same follower does move the surface once the change can move a room.
      notify({ ...NO_CHANGES, parts: ['roomRecords'] })

      expect(surfaces.getActiveSurface()).toEqual(current)
    },
  )
})

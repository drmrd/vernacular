import { describe, expect, it, vi } from 'vitest'
import {
  assignSurfacePaint,
  colorFromHex,
  roomSurfaceRef,
  roomTarget,
  setRoomName,
  setRoomPurpose,
  type Project,
  type RoomSurfaceKind,
  type RoomSurfaceRef,
  type SurfaceRef,
} from '../../core'
import { LEFT_POINT, roomNodeAt } from '../../core/commands/testing/room-finish-fixtures'
import {
  drawPartition,
  GROUND_FLOOR_ID,
  twoLoopsWithoutRecords,
  twoLoopsWithRecordHolding,
} from '../../core/commands/testing/room-record-fixtures'
import type { EditorSession } from '../../session'
import { createEditorSession } from '../../session/testing'
import { followActiveRoomSurface } from './room-surface-follower'
import { createSurfaceSelectionStore } from './surface-selection-store'

const PLASTER = colorFromHex('#d8cfc0')

/** A session and a surface selection with the follower on them, and nothing selected. */
function followingSurfacesOf(project: Project) {
  const session = createEditorSession(project)
  const surfaces = createSurfaceSelectionStore()
  const unsubscribe = followActiveRoomSurface(session, surfaces)
  return { session, surfaces, unsubscribe }
}

/** The surface of the ground floor room as the room is named now. */
const groundRoomSurface = (session: EditorSession, kind: RoomSurfaceKind): RoomSurfaceRef =>
  roomSurfaceRef(kind, roomNodeAt(session.getProject(), LEFT_POINT))

/** Follows the project with that surface of its ground floor room active. */
function followingGroundRoom(project: Project, kind: RoomSurfaceKind = 'room-walls') {
  const followed = followingSurfacesOf(project)
  const active = groundRoomSurface(followed.session, kind)
  followed.surfaces.select(active)
  return { ...followed, active }
}

const CHANGES_THAT_KEEP_THE_ID = [
  {
    change: 'a new purpose',
    apply: (session: EditorSession) =>
      session.dispatch(
        setRoomPurpose(roomTarget(roomNodeAt(session.getProject(), LEFT_POINT)), 'kitchen'),
      ),
  },
  {
    change: 'a finish',
    apply: (session: EditorSession) =>
      session.dispatch(assignSurfacePaint(groundRoomSurface(session, 'room-walls'), PLASTER)),
  },
]

const SURFACES_OF_NO_ROOM: readonly SurfaceRef[] = [
  { kind: 'wall-face', wallId: `${GROUND_FLOOR_ID}-south`, side: 'left' },
  { kind: 'story-walls', floorId: GROUND_FLOOR_ID },
]

describe('followActiveRoomSurface', () => {
  it.each(CHANGES_THAT_KEEP_THE_ID)(
    'leaves the active surface and the store alone when $change keeps the id of the room',
    ({ apply }) => {
      const { session, surfaces, active } = followingGroundRoom(
        twoLoopsWithRecordHolding({ name: 'Kitchen' }),
      )
      const projectBefore = structuredClone(session.getProject())
      const onStoreChange = vi.fn()
      surfaces.subscribe(onStoreChange)

      apply(session)

      expect(session.getProject()).not.toEqual(projectBefore)
      expect(surfaces.getActiveSurface()).toBe(active)
      expect(onStoreChange).not.toHaveBeenCalled()
    },
  )

  it('keeps the surface of a room that is gone, which names the room again after an undo', () => {
    const { session, surfaces, active } = followingGroundRoom(twoLoopsWithoutRecords())

    session.dispatch(drawPartition())

    expect(groundRoomSurface(session, 'room-walls').roomId).not.toBe(active.roomId)
    expect(surfaces.getActiveSurface()).toBe(active)

    session.undo()

    expect(surfaces.getActiveSurface()).toBe(active)
    expect(active).toEqual(groundRoomSurface(session, 'room-walls'))
  })

  it('follows a room that loses its record after a change of its walls kept its id', () => {
    const { session, surfaces, active } = followingGroundRoom(
      twoLoopsWithRecordHolding({ name: 'Kitchen' }),
    )
    session.dispatch(drawPartition())
    expect(surfaces.getActiveSurface()).toBe(active)

    const room = roomTarget(roomNodeAt(session.getProject(), LEFT_POINT))
    session.dispatch(setRoomName(room, ''))

    const walls = groundRoomSurface(session, 'room-walls')
    expect(walls.roomId).toMatch(/^room:faces:/)
    expect(surfaces.getActiveSurface()).toEqual(walls)
  })

  it.each<RoomSurfaceKind>(['room-floor', 'room-ceiling'])(
    'keeps the %s of a room active through its first finish, the undo, and the redo',
    (kind) => {
      const { session, surfaces, active } = followingGroundRoom(twoLoopsWithoutRecords(), kind)

      session.dispatch(assignSurfacePaint(active, PLASTER))

      const finished = groundRoomSurface(session, kind)
      expect(finished.roomId).not.toBe(active.roomId)
      expect(surfaces.getActiveSurface()).toEqual(finished)

      session.undo()

      expect(surfaces.getActiveSurface()).toEqual(active)

      session.redo()

      expect(surfaces.getActiveSurface()).toEqual(finished)
    },
  )

  it.each(SURFACES_OF_NO_ROOM)(
    'keeps an active $kind, selected after a room surface, through the first finish of the room',
    (surface) => {
      const { session, surfaces } = followingGroundRoom(twoLoopsWithoutRecords())
      surfaces.select(surface)
      const unfinished = groundRoomSurface(session, 'room-walls')

      session.dispatch(assignSurfacePaint(unfinished, PLASTER))

      expect(groundRoomSurface(session, 'room-walls').roomId).not.toBe(unfinished.roomId)
      expect(surfaces.getActiveSurface()).toBe(surface)
    },
  )

  it('leaves nothing active through the first finish of a room whose surface was cleared', () => {
    const { session, surfaces, active } = followingGroundRoom(twoLoopsWithoutRecords())
    surfaces.clear()

    session.dispatch(assignSurfacePaint(active, PLASTER))

    expect(groundRoomSurface(session, 'room-walls').roomId).not.toBe(active.roomId)
    expect(surfaces.getActiveSurface()).toBeNull()
  })

  it('stops following once the returned function is called', () => {
    const { session, surfaces, unsubscribe, active } = followingGroundRoom(twoLoopsWithoutRecords())

    unsubscribe()
    session.dispatch(assignSurfacePaint(active, PLASTER))

    expect(groundRoomSurface(session, 'room-walls').roomId).not.toBe(active.roomId)
    expect(surfaces.getActiveSurface()).toBe(active)
  })
})

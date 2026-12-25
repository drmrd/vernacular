import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, render } from '@testing-library/react'
import {
  EditorSessionProvider,
  SelectionProvider,
  SurfaceSelectionProvider,
  createSelectionStore,
  createSurfaceSelectionStore,
} from '../../bridge'
import {
  removeElements,
  roomSurfaceRef,
  roomTarget,
  setRoomName,
  type Point,
  type RoomSurfaceKind,
  type SurfaceRef,
} from '../../core'
import {
  LEFT_POINT,
  PARTITION_WALL_ID,
  RIGHT_POINT,
  roomNodeAt,
  twoRoomProject,
} from '../../core/commands/testing/room-finish-fixtures'
import { GROUND_FLOOR_ID, UPPER_FLOOR_ID } from '../../core/commands/testing/room-record-fixtures'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { createEditorSession } from '../../session/testing'
import { useEntitySurfaceBridge } from './use-entity-surface-bridge'

afterEach(cleanup)

const storyCeiling: SurfaceRef = { kind: 'ceiling', floorId: GROUND_FLOOR_ID }

function Bridge() {
  useEntitySurfaceBridge()
  return null
}

function mountBridge() {
  const session = createEditorSession(twoRoomProject())
  const selection = createSelectionStore()
  const surfaces = createSurfaceSelectionStore()
  render(
    <EditorSessionProvider session={session}>
      <SelectionProvider store={selection}>
        <SurfaceSelectionProvider store={surfaces}>
          <Bridge />
        </SurfaceSelectionProvider>
      </SelectionProvider>
    </EditorSessionProvider>,
  )
  const roomAt = (point: Point, floorId?: string) =>
    roomNodeAt(session.getProject(), point, floorId)
  return {
    session,
    selection,
    roomAt,
    active: () => surfaces.getActiveSurface(),
    surfaceAt: (kind: RoomSurfaceKind, point: Point, floorId?: string) =>
      roomSurfaceRef(kind, roomAt(point, floorId)),
    selectRoom: (point: Point, floorId?: string) =>
      act(() => selection.select(elementRefOf(roomAt(point, floorId).id))),
    choose: (surface: SurfaceRef) => act(() => surfaces.select(surface)),
    nameLeftRoom: () =>
      act(() => {
        session.dispatch(setRoomName(roomTarget(roomAt(LEFT_POINT)), 'Parlor'))
      }),
  }
}

type MountedBridge = ReturnType<typeof mountBridge>

const clearSelection = ({ selection }: MountedBridge) => selection.clear()
const selectBothRooms = ({ selection, roomAt }: MountedBridge) =>
  selection.setSelection([LEFT_POINT, RIGHT_POINT].map((point) => elementRefOf(roomAt(point).id)))

describe('useEntitySurfaceBridge when the selected room stays or returns', () => {
  it('leaves the ceiling of the story the target on a second click on the selected room', () => {
    const bridge = mountBridge()
    bridge.selectRoom(LEFT_POINT)
    bridge.choose(storyCeiling)

    bridge.selectRoom(LEFT_POINT)

    expect(bridge.active()).toEqual(storyCeiling)
  })

  it.each([
    ['the selection was cleared', clearSelection],
    ['both rooms were selected', selectBothRooms],
  ])("makes the room's own ceiling the target when it is selected after %s", (_, leave) => {
    const bridge = mountBridge()
    bridge.selectRoom(LEFT_POINT)
    bridge.choose(storyCeiling)
    act(() => leave(bridge))

    bridge.selectRoom(LEFT_POINT)

    expect(bridge.active()).toEqual(bridge.surfaceAt('room-ceiling', LEFT_POINT))
  })
})

describe('useEntitySurfaceBridge when the selected room gets another id', () => {
  it("moves the target with the room's own ceiling through its first name and the undo", () => {
    const bridge = mountBridge()
    bridge.selectRoom(LEFT_POINT)
    const unnamed = bridge.surfaceAt('room-ceiling', LEFT_POINT)
    bridge.choose(unnamed)

    bridge.nameLeftRoom()
    const named = bridge.surfaceAt('room-ceiling', LEFT_POINT)

    expect(named.roomRecordId).toBeDefined()
    expect(bridge.active()).toEqual(named)

    act(() => {
      bridge.session.undo()
    })

    expect(bridge.active()).toEqual(unnamed)
  })

  it('leaves the ceiling of the story the target through a first name, its undo, and its redo', () => {
    const bridge = mountBridge()
    bridge.selectRoom(LEFT_POINT)
    bridge.choose(storyCeiling)

    bridge.nameLeftRoom()
    expect(bridge.active()).toEqual(storyCeiling)

    act(() => {
      bridge.session.undo()
    })
    expect(bridge.active()).toEqual(storyCeiling)

    act(() => {
      bridge.session.redo()
    })
    expect(bridge.active()).toEqual(storyCeiling)
  })
})

describe('useEntitySurfaceBridge when another room is selected after the story was chosen', () => {
  it.each([
    ['the other room of the story', RIGHT_POINT, GROUND_FLOOR_ID],
    ['a room of another story', LEFT_POINT, UPPER_FLOOR_ID],
  ])('makes the floor of %s the target', (_, point, floorId) => {
    const bridge = mountBridge()
    bridge.selectRoom(LEFT_POINT)
    bridge.choose({ kind: 'floor', floorId })

    bridge.selectRoom(point, floorId)

    expect(bridge.active()).toEqual(bridge.surfaceAt('room-floor', point, floorId))
  })

  it('makes the floor of the merged room the target once the wall between is removed', () => {
    const bridge = mountBridge()
    bridge.selectRoom(LEFT_POINT)
    bridge.choose({ kind: 'floor', floorId: GROUND_FLOOR_ID })
    act(() => {
      bridge.session.dispatch(removeElements([elementRefOf(`wall:${PARTITION_WALL_ID}`)]))
    })

    expect(bridge.roomAt(LEFT_POINT).id).toBe(bridge.roomAt(RIGHT_POINT).id)

    bridge.selectRoom(RIGHT_POINT)

    expect(bridge.active()).toEqual(bridge.surfaceAt('room-floor', RIGHT_POINT))
  })
})

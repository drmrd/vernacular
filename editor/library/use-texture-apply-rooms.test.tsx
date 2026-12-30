import { afterEach, describe, expect, it } from 'vitest'
import type { ReactNode } from 'react'
import { act, cleanup, renderHook } from '@testing-library/react'
import {
  EditorSessionProvider,
  SelectionProvider,
  SurfaceSelectionProvider,
  createSelectionStore,
  createSurfaceSelectionStore,
} from '../../bridge'
import {
  assignSurfaceTreatment,
  colorFromHex,
  ownSurfacePaint,
  solidTreatment,
  surfaceKey,
  tiledImageTreatment,
  type Point,
  type SurfaceRef,
} from '../../core'
import {
  LEFT_POINT,
  RIGHT_POINT,
  roomNodeAt,
  roomSurfaceAt,
  twoRoomProject,
} from '../../core/commands/testing/room-finish-fixtures'
import { GROUND_FLOOR_ID } from '../../core/commands/testing/room-record-fixtures'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { createEditorSession } from '../../session/testing'
import { BRICK, GRASS } from '../paint/texture-picker-test-support'
import { useTextureApply } from './use-texture-apply'

afterEach(cleanup)

const STORY_FLOOR: SurfaceRef = { kind: 'floor', floorId: GROUND_FLOOR_ID }
const MAROON = colorFromHex('#6e2b2b')
const UMBER = colorFromHex('#635147')
const STORY_IMAGE = tiledImageTreatment(GRASS.reference, { tint: MAROON, rotation: 90 })

/** Two rooms on a story whose floor has an image. The left room is selected, no surface is. */
function mountLeftRoom() {
  const project = twoRoomProject()
  project.paint = { [surfaceKey(STORY_FLOOR)]: STORY_IMAGE }
  const session = createEditorSession(project)
  const rooms = createSelectionStore()
  const surfaces = createSurfaceSelectionStore()
  const roomAt = (point: Point) => roomNodeAt(session.getProject(), point)
  const floorOf = (point: Point) => roomSurfaceAt(session.getProject(), point)
  rooms.select(elementRefOf(roomAt(LEFT_POINT).id))
  const wrapper = ({ children }: { children: ReactNode }) => (
    <EditorSessionProvider session={session}>
      <SelectionProvider store={rooms}>
        <SurfaceSelectionProvider store={surfaces}>{children}</SurfaceSelectionProvider>
      </SelectionProvider>
    </EditorSessionProvider>
  )
  const hook = renderHook(() => useTextureApply(), { wrapper })
  return {
    session,
    hook,
    floorOf,
    choose: (surface: SurfaceRef) => act(() => surfaces.select(surface)),
    leftRoomEntry: () => ownSurfacePaint(session.getProject(), floorOf(LEFT_POINT)),
    storyEntry: () => session.getProject().paint?.[surfaceKey(STORY_FLOOR)],
  }
}

describe('useTextureApply for the own floor of the selected room', () => {
  it('marks the image the room takes from its story, and choosing it dispatches nothing', () => {
    const { session, hook, floorOf, choose } = mountLeftRoom()
    choose(floorOf(LEFT_POINT))
    const paintBefore = session.getProject().paint

    expect(hook.result.current.canApply).toBe(true)
    expect(hook.result.current.activeTexture).toEqual(GRASS.reference)

    act(() => hook.result.current.apply(GRASS))

    expect(session.canUndo()).toBe(false)
    expect(session.getProject().paint).toBe(paintBefore)
  })

  it('stores another image for the room alone, over the tint and turn it shows, in one step', () => {
    const { session, hook, floorOf, choose, leftRoomEntry, storyEntry } = mountLeftRoom()
    choose(floorOf(LEFT_POINT))
    const paintBefore = session.getProject().paint

    act(() => hook.result.current.apply(BRICK))

    expect(leftRoomEntry()).toEqual(
      tiledImageTreatment(BRICK.reference, { tint: MAROON, rotation: 90 }),
    )
    expect(storyEntry()).toEqual(STORY_IMAGE)

    act(() => {
      session.undo()
    })

    expect(session.getProject().paint).toEqual(paintBefore)
    expect(session.canUndo()).toBe(false)
  })

  it('marks no image on a room with its own color, and tints a chosen image with it', () => {
    const { session, hook, floorOf, choose, leftRoomEntry } = mountLeftRoom()
    act(() => {
      session.dispatch(assignSurfaceTreatment(floorOf(LEFT_POINT), solidTreatment(UMBER, 'matte')))
    })
    choose(floorOf(LEFT_POINT))

    expect(hook.result.current.activeTexture).toBeNull()

    act(() => hook.result.current.apply(GRASS))

    expect(leftRoomEntry()).toEqual(
      tiledImageTreatment(GRASS.reference, { tint: UMBER, rotation: 0 }),
    )
  })

  it('marks the own image of the room over that of its story, and choosing it stores nothing', () => {
    const { session, hook, floorOf, choose } = mountLeftRoom()
    act(() => {
      session.dispatch(
        assignSurfaceTreatment(
          floorOf(LEFT_POINT),
          tiledImageTreatment(BRICK.reference, { tint: UMBER, rotation: 0 }),
        ),
      )
    })
    choose(floorOf(LEFT_POINT))
    const paintBefore = session.getProject().paint

    expect(hook.result.current.activeTexture).toEqual(BRICK.reference)

    act(() => hook.result.current.apply(BRICK))

    expect(session.getProject().paint).toBe(paintBefore)
  })

  it('cannot apply while the floor of another room is active', () => {
    const { session, hook, floorOf, choose } = mountLeftRoom()
    choose(floorOf(RIGHT_POINT))

    expect(hook.result.current.canApply).toBe(false)
    expect(hook.result.current.activeTexture).toBeNull()

    act(() => hook.result.current.apply(BRICK))

    expect(session.canUndo()).toBe(false)
  })
})

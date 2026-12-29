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
  colorFromHex,
  roomSurfaceKey,
  solidTreatment,
  surfaceKey,
  tiledImageTreatment,
  type Project,
  type SurfaceRef,
} from '../../core'
import {
  LEFT_POINT,
  PARTITION_WALL_ID,
  RIGHT_POINT,
  roomNodeAt,
  roomSurfaceAt,
  twoRoomProject,
} from '../../core/commands/testing/room-finish-fixtures'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { createEditorSession } from '../../session/testing'
import { BRICK, GRASS } from '../paint/texture-picker-test-support'
import { painted, wallsOfRoomAt } from '../plan/indoor-wall-test-support'
import { useTextureApply } from './use-texture-apply'

afterEach(cleanup)

const MAROON = colorFromHex('#6e2b2b')
const GRASS_WALLS = tiledImageTreatment(GRASS.reference, { tint: MAROON })
const BRICK_WALLS = tiledImageTreatment(BRICK.reference, { tint: MAROON })

const sideOf = (wallId: string): SurfaceRef => ({ kind: 'wall-face', wallId, side: 'left' })

/** The library over a live session, with a wall selected and no surface active. */
function mountWall(project: Project, wallId = PARTITION_WALL_ID) {
  const session = createEditorSession(project)
  const selection = createSelectionStore()
  const surfaces = createSurfaceSelectionStore()
  selection.select(elementRefOf(`wall:${wallId}`))
  const wrapper = ({ children }: { children: ReactNode }) => (
    <EditorSessionProvider session={session}>
      <SelectionProvider store={selection}>
        <SurfaceSelectionProvider store={surfaces}>{children}</SurfaceSelectionProvider>
      </SelectionProvider>
    </EditorSessionProvider>
  )
  const hook = renderHook(() => useTextureApply(), { wrapper })
  return {
    session,
    hook,
    choose: (surface: SurfaceRef) => act(() => surfaces.select(surface)),
    paint: () => session.getProject().paint,
  }
}

const leftRoomWalls = (project: Project) => roomSurfaceAt(project, LEFT_POINT, 'room-walls')

describe('useTextureApply for the walls of a room from a selected wall', () => {
  it('marks the image of the room, and stores another for the room in one step', () => {
    const project = painted(twoRoomProject(), [wallsOfRoomAt(LEFT_POINT), GRASS_WALLS])
    const { session, hook, choose, paint } = mountWall(project)
    choose(leftRoomWalls(project))

    expect(hook.result.current.canApply).toBe(true)
    expect(hook.result.current.activeTexture).toEqual(GRASS.reference)

    act(() => hook.result.current.apply(BRICK))

    expect(Object.values(paint() ?? {})).toEqual([BRICK_WALLS])
    act(() => {
      session.undo()
    })
    expect(paint()).toEqual(project.paint)
    expect(session.canUndo()).toBe(false)
  })

  it('stores the first image of a room with the record of that room', () => {
    const { session, hook, choose, paint } = mountWall(twoRoomProject())
    choose(leftRoomWalls(session.getProject()))

    act(() => hook.result.current.apply(GRASS))

    const recordId = roomNodeAt(session.getProject(), LEFT_POINT).recordId ?? ''
    expect(session.getProject().roomRecords).toHaveLength(1)
    expect(Object.keys(paint() ?? {})).toEqual([roomSurfaceKey('room-walls', recordId)])
    act(() => {
      session.undo()
    })
    expect(paint() ?? {}).toEqual({})
    expect(session.canUndo()).toBe(false)
  })
})

describe('useTextureApply under "This wall" beside a room', () => {
  it('marks the image of the room, and choosing it dispatches nothing', () => {
    const project = painted(twoRoomProject(), [wallsOfRoomAt(LEFT_POINT), GRASS_WALLS])
    const { session, hook, choose } = mountWall(project)
    choose(sideOf(PARTITION_WALL_ID))

    expect(hook.result.current.activeTexture).toEqual(GRASS.reference)

    act(() => hook.result.current.apply(GRASS))

    expect(session.canUndo()).toBe(false)
  })

  it('stores an image on the side over the color of its room, as the tint', () => {
    const project = painted(twoRoomProject(), [
      wallsOfRoomAt(LEFT_POINT),
      solidTreatment(MAROON, 'matte'),
    ])
    const { hook, choose, paint } = mountWall(project)
    choose(sideOf(PARTITION_WALL_ID))

    act(() => hook.result.current.apply(BRICK))

    expect(paint()).toEqual({
      ...project.paint,
      [surfaceKey(sideOf(PARTITION_WALL_ID))]: BRICK_WALLS,
    })
  })

  it('marks the image that both rooms along the side show, and choosing it dispatches nothing', () => {
    const project = painted(
      twoRoomProject(),
      [wallsOfRoomAt(LEFT_POINT), GRASS_WALLS],
      [wallsOfRoomAt(RIGHT_POINT), GRASS_WALLS],
    )
    const { session, hook, choose } = mountWall(project, 'g-south')
    choose(sideOf('g-south'))

    expect(hook.result.current.activeTexture).toEqual(GRASS.reference)

    act(() => hook.result.current.apply(GRASS))

    expect(session.canUndo()).toBe(false)
  })

  it('marks no image where the rooms along the side differ', () => {
    const project = painted(
      twoRoomProject(),
      [wallsOfRoomAt(LEFT_POINT), GRASS_WALLS],
      [wallsOfRoomAt(RIGHT_POINT), BRICK_WALLS],
    )
    const { hook, choose } = mountWall(project, 'g-south')
    choose(sideOf('g-south'))

    expect(hook.result.current.canApply).toBe(true)
    expect(hook.result.current.activeTexture).toBeNull()
  })
})

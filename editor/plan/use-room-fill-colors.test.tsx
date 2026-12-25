import { act, cleanup, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { EditorSessionProvider } from '../../bridge'
import { assignSurfaceTreatment, colorFromHex, solidTreatment } from '../../core'
import { twoRoomProject } from '../../core/commands/testing/room-finish-fixtures'
import { GROUND_FLOOR_ID } from '../../core/commands/testing/room-record-fixtures'
import { createEditorSession } from '../../session/testing'
import { useRoomFillColors } from './use-room-fill-colors'

afterEach(cleanup)

const RED = '#aa2211'
const PAINT_STORY_FLOOR = assignSurfaceTreatment(
  { kind: 'floor', floorId: GROUND_FLOOR_ID },
  solidTreatment(colorFromHex(RED), 'matte'),
)

/** The hook over the two ground floor rooms, whose ids a finish of the story leaves alone. */
function mountFills() {
  const session = createEditorSession(twoRoomProject())
  const rooms = session.getSceneGraph().rooms.filter((room) => room.floorId === GROUND_FLOOR_ID)
  const hook = renderHook((given: typeof rooms) => useRoomFillColors(given), {
    initialProps: rooms,
    wrapper: ({ children }: { children: ReactNode }) => (
      <EditorSessionProvider session={session}>{children}</EditorSessionProvider>
    ),
  })
  const paintStoryFloor = () =>
    act(() => {
      session.dispatch(PAINT_STORY_FLOOR)
    })
  const undo = () =>
    act(() => {
      session.undo()
    })
  return { ...hook, rooms, paintStoryFloor, undo }
}

describe('useRoomFillColors', () => {
  it('gives the new colors after a paint dispatch and after its undo', () => {
    const { result, rooms, paintStoryFloor, undo } = mountFills()
    expect(result.current).toEqual(new Map())

    paintStoryFloor()

    expect(rooms).toHaveLength(2)
    expect(result.current).toEqual(new Map(rooms.map((room) => [room.id, RED])))

    undo()

    expect(result.current).toEqual(new Map())
  })

  it('gives the same map across renders while the paint and the rooms stay the same', () => {
    const { result, rerender, rooms, paintStoryFloor } = mountFills()
    paintStoryFloor()
    const first = result.current

    rerender(rooms)

    expect(result.current).toBe(first)
  })

  it('gives the colors of the rooms the caller hands it now', () => {
    const { result, rerender, rooms, paintStoryFloor } = mountFills()
    paintStoryFloor()

    rerender(rooms.slice(1))

    expect(result.current).toEqual(new Map([[rooms[1]!.id, RED]]))
  })
})

import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { SurfaceSelectionProvider, createSurfaceSelectionStore } from '../../bridge'
import { finishRegionRef, roomSurfaceRef, type SurfaceRef } from '../../core'
import { roomScope, storedRegion } from '../../core/commands/testing/finish-region-fixture'
import { useRoomFinishTarget } from './use-room-finish-target'

const DADO = storedRegion('dado', roomScope('b'))
const ROOM = { id: 'room:record:b', floorId: 'g', recordId: 'b' }

/** The target of a room with a surface active, rendered again for whether it is open to the sky. */
function renderTarget(active: SurfaceRef, { openToSky }: { openToSky: boolean }) {
  const store = createSurfaceSelectionStore()
  store.select(active)
  const rendered = renderHook(
    (isOpenToSky: boolean) => useRoomFinishTarget({ ...ROOM, openToSky: isOpenToSky }, [DADO]),
    {
      initialProps: openToSky,
      wrapper: ({ children }: { children: ReactNode }) => (
        <SurfaceSelectionProvider store={store}>{children}</SurfaceSelectionProvider>
      ),
    },
  )
  return { ...rendered, store }
}

describe('the chosen area of a room that turns open to the sky', () => {
  it('gives way to the floor of the room', () => {
    const { result, rerender, store } = renderTarget(finishRegionRef(DADO), { openToSky: false })
    expect(result.current.area).toEqual(DADO)

    rerender(true)

    expect(result.current).toMatchObject({ scope: 'room', kind: 'room-floor', area: undefined })
    expect(store.getActiveSurface()).toEqual(roomSurfaceRef('room-floor', ROOM))
  })
})

describe('a press on a pressed option while walls under the sky are active', () => {
  it.each<readonly [string, SurfaceRef, SurfaceRef]>([
    [
      'the walls of the room to its floor',
      roomSurfaceRef('room-walls', ROOM),
      roomSurfaceRef('room-floor', ROOM),
    ],
    [
      'the walls of the story to its floor',
      { kind: 'story-walls', floorId: 'g' },
      { kind: 'floor', floorId: 'g' },
    ],
  ])('of "Floor" moves the active surface from %s', (_label, walls, floor) => {
    const { result, store } = renderTarget(walls, { openToSky: true })
    expect(result.current.kind).toBe('room-floor')

    act(() => result.current.selectKind('room-floor'))

    expect(store.getActiveSurface()).toEqual(floor)
  })

  it('of "This room" moves the active surface from the walls of the room to its floor', () => {
    const { result, store } = renderTarget(roomSurfaceRef('room-walls', ROOM), { openToSky: true })
    expect(result.current.scope).toBe('room')

    act(() => result.current.selectScope('room'))

    expect(store.getActiveSurface()).toEqual(roomSurfaceRef('room-floor', ROOM))
  })
})

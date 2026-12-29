import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { renderHook } from '@testing-library/react'
import { SurfaceSelectionProvider, createSurfaceSelectionStore } from '../../bridge'
import { finishRegionRef, roomSurfaceRef } from '../../core'
import { roomScope, storedRegion } from '../../core/commands/testing/finish-region-fixture'
import { useRoomFinishTarget } from './use-room-finish-target'

const DADO = storedRegion('dado', roomScope('b'))
const ROOM = { id: 'room:record:b', floorId: 'g', recordId: 'b' }

/** The target of a room with its area active, rendered again for whether it is open to the sky. */
function renderOnArea() {
  const store = createSurfaceSelectionStore()
  store.select(finishRegionRef(DADO))
  const rendered = renderHook(
    (openToSky: boolean) => useRoomFinishTarget({ ...ROOM, openToSky }, [DADO]),
    {
      initialProps: false,
      wrapper: ({ children }: { children: ReactNode }) => (
        <SurfaceSelectionProvider store={store}>{children}</SurfaceSelectionProvider>
      ),
    },
  )
  return { ...rendered, store }
}

describe('the chosen area of a room that turns open to the sky', () => {
  it('gives way to the floor of the room', () => {
    const { result, rerender, store } = renderOnArea()
    expect(result.current.area).toEqual(DADO)

    rerender(true)

    expect(result.current).toMatchObject({ scope: 'room', kind: 'room-floor', area: undefined })
    expect(store.getActiveSurface()).toEqual(roomSurfaceRef('room-floor', ROOM))
  })
})

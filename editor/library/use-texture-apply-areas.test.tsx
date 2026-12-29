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
  addFinishRegion,
  assignSurfaceTreatment,
  colorFromHex,
  finishRegionRef,
  tiledImageTreatment,
} from '../../core'
import { regionKey, wainscotParts } from '../../core/commands/testing/finish-region-fixture'
import {
  LEFT_POINT,
  roomNodeAt,
  twoRoomProject,
} from '../../core/commands/testing/room-finish-fixtures'
import { GROUND_FLOOR_ID } from '../../core/commands/testing/room-record-fixtures'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { createEditorSession } from '../../session/testing'
import { BRICK, GRASS } from '../paint/texture-picker-test-support'
import { useTextureApply } from './use-texture-apply'

afterEach(cleanup)

const MAROON = colorFromHex('#6e2b2b')
const GRASS_IMAGE = tiledImageTreatment(GRASS.reference, { tint: MAROON, rotation: 90 })

type Place = 'a room' | 'the outside'

/** A wall of the two room house selected, with an area that it has as the active surface. */
function mountArea(place: Place) {
  const session = createEditorSession(twoRoomProject())
  const target =
    place === 'a room'
      ? { kind: 'room' as const, room: roomNodeAt(session.getProject(), LEFT_POINT) }
      : { kind: 'story-exterior' as const, floorId: GROUND_FLOOR_ID }
  session.dispatch(addFinishRegion({ id: 'dado', parts: wainscotParts(), target }))
  const area = finishRegionRef(session.getProject().finishRegions![0]!)
  const entities = createSelectionStore()
  const surfaces = createSurfaceSelectionStore()
  entities.select(elementRefOf('wall:g-south'))
  surfaces.select(area)
  const wrapper = ({ children }: { children: ReactNode }) => (
    <EditorSessionProvider session={session}>
      <SelectionProvider store={entities}>
        <SurfaceSelectionProvider store={surfaces}>{children}</SurfaceSelectionProvider>
      </SelectionProvider>
    </EditorSessionProvider>
  )
  const hook = renderHook(() => useTextureApply(), { wrapper })
  const entry = () => session.getProject().paint?.[regionKey('dado')]
  return { session, hook, entry, area }
}

describe.each<Place>(['a room', 'the outside'])('useTextureApply on an area of %s', (place) => {
  it('marks the image of the area as the active texture', () => {
    const { session, hook, area } = mountArea(place)

    act(() => void session.dispatch(assignSurfaceTreatment(area, GRASS_IMAGE)))

    expect(hook.result.current.canApply).toBe(true)
    expect(hook.result.current.activeTexture).toEqual(GRASS.reference)
  })

  it('stores a chosen image on the area, with the tint and turn that it had', () => {
    const { session, hook, entry, area } = mountArea(place)
    act(() => void session.dispatch(assignSurfaceTreatment(area, GRASS_IMAGE)))

    act(() => hook.result.current.apply(BRICK))

    expect(entry()).toEqual(tiledImageTreatment(BRICK.reference, { tint: MAROON, rotation: 90 }))
    expect(hook.result.current.activeTexture).toEqual(BRICK.reference)
  })

  it('applies nothing once the adding of the area is undone', () => {
    const { session, hook } = mountArea(place)
    expect(hook.result.current.canApply).toBe(true)

    act(() => void session.undo())

    expect(hook.result.current.canApply).toBe(false)
  })
})

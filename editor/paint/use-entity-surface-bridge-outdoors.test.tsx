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
  assignSurfacePaint,
  colorFromHex,
  exteriorRegionRef,
  solidTreatment,
  surfaceKey,
  type Project,
  type SurfaceRef,
} from '../../core'
import {
  HOUSE_FLOOR_ID,
  houseFloor,
  houseProject,
  houseWall,
  houseWalls,
} from '../../core/bay/bay-house-test-support'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { createEditorSession } from '../../session/testing'
import { useEntitySurfaceBridge } from './use-entity-surface-bridge'

afterEach(cleanup)

const GARDEN = houseWall('garden', { x: 0, y: 9000 }, { x: 4000, y: 9000 })
const SAGE = colorFromHex('#8a9a7b')
const STORY: SurfaceRef = { kind: 'story-exterior', floorId: HOUSE_FLOOR_ID }
const CLAD_STORY: Project['paint'] = { [surfaceKey(STORY)]: solidTreatment(SAGE, 'matte') }

function Bridge() {
  useEntitySurfaceBridge()
  return null
}

/** A house and a garden wall north of it, over a live session. */
function mountBridge(paint: Project['paint'] = {}) {
  const project = houseProject(houseFloor([], { walls: [...houseWalls(), GARDEN] }))
  const session = createEditorSession({ ...project, paint })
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
  return {
    session,
    active: () => surfaces.getActiveSurface(),
    choose: (surface: SurfaceRef) => act(() => surfaces.select(surface)),
    select: (key: string) => act(() => selection.select(elementRefOf(key))),
    pressEscape: () => act(() => selection.clear()),
    /** A click in 3D sets the surface it picked and then the selection. */
    clickInThreeD: (wallId: string, side: 'left' | 'right') =>
      act(() => {
        surfaces.select(exteriorRegionRef(wallId, side))
        selection.select(elementRefOf(`wall:${wallId}`))
      }),
  }
}

describe('the outdoor paint target over a live session', () => {
  it('Escape and reselect on a clad story: a garden wall clicked on its right starts on its left', () => {
    const bridge = mountBridge(CLAD_STORY)
    bridge.clickInThreeD('garden', 'right')
    bridge.pressEscape()

    bridge.select('wall:garden')

    expect(bridge.active()).toEqual(exteriorRegionRef('garden', 'left'))
  })

  it('starts a wall chosen again after a chair on its outdoor side', () => {
    const bridge = mountBridge(CLAD_STORY)
    bridge.select('wall:south')
    bridge.choose({ kind: 'wall-face', wallId: 'south', side: 'left' })
    bridge.select('furniture:chair-1')

    bridge.select('wall:south')

    expect(bridge.active()).toEqual(exteriorRegionRef('south', 'right'))
  })

  it('leaves the chosen surface the target through a cladding choice', () => {
    const bridge = mountBridge()
    bridge.select('wall:garden')
    bridge.choose(STORY)

    act(() => bridge.session.dispatch(assignSurfacePaint(STORY, SAGE)))

    expect(bridge.active()).toEqual(STORY)
  })

  it('reads the paint as it is when the selection changes, not as it was at mount', () => {
    const bridge = mountBridge()
    act(() =>
      bridge.session.dispatch(assignSurfacePaint(exteriorRegionRef('garden', 'right'), SAGE)),
    )

    bridge.select('wall:garden')

    expect(bridge.active()).toEqual(exteriorRegionRef('garden', 'right'))
  })
})

import { act, cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PerspectiveCamera, Raycaster } from 'three'
import { afterEach, describe, expect, it } from 'vitest'

import {
  EditorSessionProvider,
  SelectionProvider,
  SurfaceSelectionProvider,
  createSelectionStore,
  createSurfaceSelectionStore,
  useSelectedElements,
} from '../../bridge'
import { centerClick, stubCanvas } from '../../bridge/react/scene-pick-test-support'
import { commitSelectionAt } from '../../bridge/react/scene-selection'
import {
  WALL_KIND_ID,
  addWall,
  exteriorRegionRef,
  surfaceKey,
  type Project,
  type SurfaceRef,
} from '../../core'
import {
  HOUSE_FLOOR_ID,
  UPPER_FLOOR_ID,
  houseFloor,
  houseProject,
  houseWall,
  houseWalls,
  houseWithUpperFloor,
} from '../../core/bay/bay-house-test-support'
import { ElementInspectorScene } from '../../editor/elements/element-inspector-scene-test-support'
import { wallEditor } from '../../editor/elements/wall/wall-editor'
import { claddingOf, paintOf } from '../../editor/paint/cladding-values-fixtures-test-support'
import { useEntitySurfaceBridge } from '../../editor/paint/use-entity-surface-bridge'
import { scopeOption } from '../../editor/plan/wall-finish-section-outside-fixtures-test-support'
import { createEditorSession } from '../../session/testing'

// The paint target of a click or a selection, followed through the choices of the wall inspector.

afterEach(cleanup)

const GARDEN = houseWall('garden', { x: 0, y: 9000 }, { x: 4000, y: 9000 })
const story = (floorId: string): SurfaceRef => ({ kind: 'story-exterior', floorId })
const STORY = story(HOUSE_FLOOR_ID)
const SOUTH_FACE = exteriorRegionRef('south', 'right')
const wall = (id: string) => ({ kind: WALL_KIND_ID, id })

type Session = ReturnType<typeof createEditorSession>

function SelectedWall({ session }: { session: Session }) {
  useEntitySurfaceBridge()
  const [element, ...others] = useSelectedElements()
  if (element === undefined || others.length > 0) return null
  return (
    <ElementInspectorScene
      editor={wallEditor}
      session={session}
      element={element}
      activeFloorId={element.id.startsWith('upper-') ? UPPER_FLOOR_ID : HOUSE_FLOOR_ID}
    />
  )
}

/** A house and a garden wall, with the paint target rule and the inspector of the selected wall. */
function mountEditor(
  project: Project = houseProject(houseFloor([], { walls: [...houseWalls(), GARDEN] })),
) {
  const session = createEditorSession(project)
  const selection = createSelectionStore()
  const surfaces = createSurfaceSelectionStore()
  render(
    <EditorSessionProvider session={session}>
      <SelectionProvider store={selection}>
        <SurfaceSelectionProvider store={surfaces}>
          <SelectedWall session={session} />
        </SurfaceSelectionProvider>
      </SelectionProvider>
    </EditorSessionProvider>,
  )
  const clickInThreeD = (wallId: string, side: 'left' | 'right' = 'right') =>
    act(() =>
      commitSelectionAt(centerClick(), {
        domElement: stubCanvas(),
        camera: new PerspectiveCamera(),
        raycaster: new Raycaster(),
        pick: () => ({
          element: wall(wallId),
          surface: exteriorRegionRef(wallId, side),
          point: null,
        }),
        selection,
        surfaceSelection: surfaces,
        readScene: () => ({ graph: session.getSceneGraph(), paint: session.getProject().paint }),
      }),
    )
  return {
    session,
    clickInThreeD,
    clickOnPlan: (wallId: string) => act(() => selection.select(wall(wallId))),
    addToSelection: (wallId: string) => act(() => selection.toggle(wall(wallId))),
    pressEscape: () => act(() => selection.clear()),
    active: () => surfaces.getActiveSurface(),
    paint: () => session.getProject().paint,
  }
}

const choose = async (name: string) => userEvent.setup().click(screen.getByRole('radio', { name }))

describe('the first cladding on a story', () => {
  it.each([
    ['Two choices in a row', false],
    ['Two choices with a plan click between them', true],
  ])('%s', async (_, clicksOnPlan) => {
    const editor = mountEditor()
    editor.clickInThreeD('south')
    await choose('Clapboard siding')
    if (clicksOnPlan) editor.clickOnPlan('south')

    await choose('Board and batten')

    expect(editor.paint()).toEqual(paintOf([STORY, claddingOf('board-and-batten')]))
    expect(editor.active()).toEqual(STORY)
  })

  it('Escape and reselect on a bare story', () => {
    const editor = mountEditor()
    editor.clickInThreeD('south')
    editor.clickInThreeD('south')
    expect(editor.active()).toEqual(SOUTH_FACE)
    editor.pressEscape()

    editor.clickOnPlan('south')

    expect(editor.active()).toEqual(STORY)
  })

  it('Several selected, then one', () => {
    const editor = mountEditor()
    editor.clickInThreeD('south')
    editor.clickInThreeD('south')
    expect(editor.active()).toEqual(SOUTH_FACE)
    editor.addToSelection('east')

    editor.clickOnPlan('south')

    expect(editor.active()).toEqual(STORY)
  })

  it('Undo of the first cladding', async () => {
    const editor = mountEditor()
    editor.clickInThreeD('south')
    editor.clickInThreeD('south')
    await choose('Clapboard siding')

    act(() => {
      editor.session.undo()
    })

    expect(editor.paint()).toBeUndefined()
    expect(editor.active()).toEqual(SOUTH_FACE)
  })
})

describe('the paint target of the next wall', () => {
  it('Two stories', async () => {
    const paint = paintOf([STORY, claddingOf('clapboard')])
    const editor = mountEditor({ ...houseWithUpperFloor(), paint })
    editor.clickOnPlan('south')
    await userEvent.setup().click(scopeOption('This story'))
    expect(editor.active()).toEqual(STORY)

    editor.clickOnPlan('upper-south')

    expect(editor.active()).toEqual(story(UPPER_FLOOR_ID))
  })

  it('The only own cladding is on a side that lost its outdoor face', () => {
    const paint = paintOf([SOUTH_FACE, claddingOf('stucco')])
    const editor = mountEditor({ ...houseProject(houseFloor()), paint })
    act(() => {
      editor.session.dispatch(addWall(HOUSE_FLOOR_ID, { x: 0, y: 0 }, { x: 0, y: -2000 }))
      editor.session.dispatch(addWall(HOUSE_FLOOR_ID, { x: 0, y: -2000 }, { x: 8000, y: -2000 }))
      editor.session.dispatch(addWall(HOUSE_FLOOR_ID, { x: 8000, y: -2000 }, { x: 8000, y: 0 }))
    })

    editor.clickOnPlan('east')

    expect(editor.active()).toEqual(STORY)
    expect(editor.paint()?.[surfaceKey(SOUTH_FACE)]).toEqual(claddingOf('stucco'))
  })

  it('stays on the side clicked in 3D of a garden wall clad on its other side', () => {
    const paint = paintOf([exteriorRegionRef('garden', 'left'), claddingOf('stucco')])
    const project = houseProject(houseFloor([], { walls: [...houseWalls(), GARDEN] }))
    const editor = mountEditor({ ...project, paint })

    editor.clickInThreeD('garden', 'right')
    expect(editor.active()).toEqual(exteriorRegionRef('garden', 'right'))
    editor.clickOnPlan('garden')

    expect(editor.active()).toEqual(exteriorRegionRef('garden', 'right'))
  })
})

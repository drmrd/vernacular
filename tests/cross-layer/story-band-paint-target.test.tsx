import { act, cleanup, render } from '@testing-library/react'
import { PerspectiveCamera, Raycaster } from 'three'
import { afterEach, describe, expect, it } from 'vitest'

import {
  EditorSessionProvider,
  SelectionProvider,
  SurfaceSelectionProvider,
  createSelectionStore,
  createSurfaceSelectionStore,
} from '../../bridge'
import {
  CANVAS_CENTER,
  clickAt,
  pickIn,
  stubCanvas,
} from '../../bridge/react/scene-pick-test-support'
import { commitSelectionAt } from '../../bridge/react/scene-selection'
import { exteriorRegionRef, type ElementRef, type Project, type SurfaceRef } from '../../core'
import { houseUnder } from '../../core/scene/outer-wall-faces-test-support'
import { useEntitySurfaceBridge } from '../../editor/paint/use-entity-surface-bridge'
import {
  IN_THE_BAND_MM,
  IN_THE_ORIEL_BAND_MM,
  TWO_WALLS_IN_LINE,
  fromMinusY,
  houseWithOriel,
} from '../../engine/scene/room-band-wall-face-test-support'
import type { Sight } from '../../engine/scene/room-slab-band-test-support'
import { worldAt } from '../../engine/scene/wall-winding-test-support'
import { sceneOnce } from '../../engine/testing'
import { createEditorSession } from '../../session/testing'

// A click on the band between two stories goes the way of any click in the 3D pane: it selects,
// and the selection sets the face that the paint panel paints.

afterEach(cleanup)

function Bridge() {
  useEntitySurfaceBridge()
  return null
}

/** The house in the 3D pane, with the selection and the paint target that the editor shares. */
function mountPane(project: Project) {
  const session = createEditorSession(project)
  const selection = createSelectionStore()
  const surfaceSelection = createSurfaceSelectionStore()
  render(
    <EditorSessionProvider session={session}>
      <SelectionProvider store={selection}>
        <SurfaceSelectionProvider store={surfaceSelection}>
          <Bridge />
        </SurfaceSelectionProvider>
      </SelectionProvider>
    </EditorSessionProvider>,
  )
  const { root } = sceneOnce(session.getSceneGraph())
  root.updateMatrixWorld(true)

  const clickAlong = ({ from, to }: Sight, height: number) => {
    const camera = new PerspectiveCamera()
    camera.position.copy(worldAt(from, height))
    camera.lookAt(worldAt(to, height))
    camera.updateMatrixWorld(true)
    act(() =>
      commitSelectionAt(clickAt(CANVAS_CENTER, CANVAS_CENTER), {
        domElement: stubCanvas(),
        camera,
        raycaster: new Raycaster(),
        pick: pickIn(root),
        selection,
        surfaceSelection,
      }),
    )
  }
  return { selection, surfaceSelection, clickAlong }
}

interface BandClick {
  readonly where: string
  readonly project: () => Project
  readonly sight: Sight
  readonly height: number
  readonly element: ElementRef
  readonly face: SurfaceRef
}

const CLICKS: readonly BandClick[] = [
  {
    where: 'under a wall',
    project: () => houseUnder(TWO_WALLS_IN_LINE),
    sight: fromMinusY(750),
    height: IN_THE_BAND_MM,
    element: { kind: 'wall', id: 'upper-0' },
    face: exteriorRegionRef('upper-0', 'right'),
  },
  {
    where: 'under a wall drawn backward',
    project: () => houseUnder(TWO_WALLS_IN_LINE),
    sight: fromMinusY(2250),
    height: IN_THE_BAND_MM,
    element: { kind: 'wall', id: 'upper-1' },
    face: exteriorRegionRef('upper-1', 'left'),
  },
  {
    where: 'under the front of a bay',
    project: houseWithOriel,
    sight: { from: { x: 4000, y: -2675 }, to: { x: 4000, y: -675 } },
    height: IN_THE_ORIEL_BAND_MM,
    element: { kind: 'bay', id: 'bay-1' },
    face: exteriorRegionRef('bay:bay-1:facet:1', 'right'),
  },
]

describe('a click on the band in the 3D pane', () => {
  it.each(CLICKS)(
    'selects what stands above and offers its face to paint, $where',
    ({ project, sight, height, element, face }) => {
      const { selection, surfaceSelection, clickAlong } = mountPane(project())

      clickAlong(sight, height)

      expect(selection.getSelectedElements()).toEqual([element])
      expect(surfaceSelection.getActiveSurface()).toEqual(face)
    },
  )
})

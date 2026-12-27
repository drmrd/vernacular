import { render } from '@testing-library/react'
import {
  EditorSessionProvider,
  SurfaceSelectionProvider,
  createSurfaceSelectionStore,
} from '../../../bridge'
import { WALL_KIND_ID, type Bay, type Project, type SurfaceRef } from '../../../core'
import {
  HOUSE_FLOOR_ID,
  houseFloor,
  houseProject,
  houseWall,
  houseWalls,
} from '../../../core/bay/bay-house-test-support'
import { createEditorSession } from '../../../session/testing'
import { ElementInspectorScene } from '../element-inspector-scene-test-support'
import { wallEditor } from './wall-editor'

const PARTITION = houseWall('partition', { x: 6000, y: 0 }, { x: 6000, y: 6000 })
const GARDEN = houseWall('garden', { x: 0, y: 9000 }, { x: 4000, y: 9000 })

export const whole = (wallId: string, side: 'left' | 'right'): SurfaceRef => ({
  kind: 'wall-face',
  wallId,
  side,
})

/** The sample house with a partition in its room and a garden wall north of it. */
export function storyProject(bays: readonly Bay[] = []): Project {
  return houseProject(houseFloor(bays, { walls: [...houseWalls(), PARTITION, GARDEN] }))
}

/** The wall inspector over a live session, with one wall of the project selected. */
export function inspect(wallId: string, project: Project, floorId = HOUSE_FLOOR_ID) {
  const session = createEditorSession(project)
  const surfaces = createSurfaceSelectionStore()
  render(
    <EditorSessionProvider session={session}>
      <SurfaceSelectionProvider store={surfaces}>
        <ElementInspectorScene
          editor={wallEditor}
          session={session}
          element={{ kind: WALL_KIND_ID, id: wallId }}
          activeFloorId={floorId}
        />
      </SurfaceSelectionProvider>
    </EditorSessionProvider>,
  )
  return { session, surfaces, paint: () => session.getProject().paint }
}

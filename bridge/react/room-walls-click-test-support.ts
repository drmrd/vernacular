import type { ElementRef, Point, Project, SurfaceRef } from '../../core'
import { twoRoomProject } from '../../core/commands/testing/room-finish-fixtures'
import { createEditorSession } from '../../session/testing'
import { createPerceivedColorStore } from '../perceived-color/perceived-color-store'
import { createSelectionStore } from '../selection/selection-store'
import { createSurfaceSelectionStore } from '../selection/surface-selection-store'
import { centerClick, stubCanvas } from './scene-pick-test-support'
import { commitSelectionAt } from './scene-selection'

/** What the stub pick of a click on a wall returns. */
export interface Hit {
  readonly wallId: string
  readonly surface: SurfaceRef
  readonly point: Point | null
  /** The wall of `wallId`, unless the side belongs to another element, as a facet does to its bay. */
  readonly element?: ElementRef
}

export const side = (wallId: string, of: 'left' | 'right' = 'left'): SurfaceRef => ({
  kind: 'wall-face',
  wallId,
  side: of,
})

export const hit = (wallId: string, point: Point, surface = side(wallId)): Hit => ({
  wallId,
  surface,
  point,
})

type Aim = Pick<Parameters<typeof commitSelectionAt>[1], 'camera' | 'raycaster'>

// The stub pick reads neither of them.
const UNREAD_AIM = {} as unknown as Aim

/** Stores over a session of the project, and a click that answers with the paint target. */
export function clicksOn(project: Project = twoRoomProject(), { read = true } = {}) {
  const session = createEditorSession(project)
  const selection = createSelectionStore()
  const surfaceSelection = createSurfaceSelectionStore()
  const perceivedColor = createPerceivedColorStore()
  const readScene = () => ({ graph: session.getSceneGraph(), paint: session.getProject().paint })
  const click = ({ wallId, surface, point, element }: Hit) => {
    commitSelectionAt(centerClick(), {
      domElement: stubCanvas(),
      ...UNREAD_AIM,
      pick: () => ({ element: element ?? { kind: 'wall', id: wallId }, surface, point }),
      selection,
      surfaceSelection,
      perceivedColor,
      ...(read ? { readScene } : {}),
    })
    return surfaceSelection.getActiveSurface()
  }
  return { session, selection, surfaceSelection, perceivedColor, click }
}

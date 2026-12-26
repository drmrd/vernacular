import { renderHook, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { BAY_KIND_ID, type Bay, type Floor, type Project } from '../../../core'
import {
  HOUSE_FLOOR_ID,
  houseFloor,
  houseProject,
  southBay,
} from '../../../core/bay/bay-house-test-support'
import {
  EditorSessionProvider,
  SelectionProvider,
  SurfaceSelectionProvider,
  createSelectionStore,
  type EditorSession,
} from '../../../bridge'
import { useEntitySurfaceBridge } from '../../paint/use-entity-surface-bridge'
import { renderElementInspector } from '../element-editor-test-support'
import { bayEditor } from './bay-editor'
import { chooseBayMeasureFace } from './bay-measure-face-store'

export const BAY_REF = { kind: BAY_KIND_ID, id: 'bay-1' }

/** The accessible name of the button that keeps the two sides of a canted or box bay equal. */
export const LOCK_NAME = 'Keep both sides equal'

export function lockButton(): HTMLElement {
  return screen.getByRole('button', { name: LOCK_NAME })
}

/** The status line beside the lock. The Finish section has a status line of its own. */
export function lockStatus(): HTMLElement {
  return within(lockButton().parentElement!).getByRole('status')
}

export async function pressLock(): Promise<void> {
  await userEvent.setup().click(lockButton())
}

/** What the labeled field shows. */
export function textOf(label: string): string {
  return (screen.getByLabelText(label) as HTMLInputElement).value
}

/** What the status line beside the lock says. */
export function statusText(): string | null {
  return lockStatus().textContent
}

type BayInspectorScene = ReturnType<typeof renderElementInspector>

/**
 * The inspector of the bay in the middle of the south wall of the sample house, on a live session.
 * A `floor` stands in for that house, and must hold the bay.
 */
export function renderBayInspector(
  bay: Bay = southBay(),
  paint?: Project['paint'],
  floor: Floor = houseFloor([bay]),
): BayInspectorScene {
  const project = houseProject(floor)
  return renderElementInspector(bayEditor, {
    project: paint === undefined ? project : { ...project, paint },
    element: BAY_REF,
    activeFloorId: HOUSE_FLOOR_ID,
  })
}

/** Selects the bay as the app does, so that the active paint surface follows the selection. */
export function selectBay({
  session,
  surfaceSelection,
}: Pick<BayInspectorScene, 'session' | 'surfaceSelection'>): void {
  const selection = createSelectionStore()
  selection.select(BAY_REF)
  renderHook(() => useEntitySurfaceBridge(), {
    wrapper: ({ children }) => (
      <EditorSessionProvider session={session}>
        <SelectionProvider store={selection}>
          <SurfaceSelectionProvider store={surfaceSelection}>{children}</SurfaceSelectionProvider>
        </SelectionProvider>
      </EditorSessionProvider>
    ),
  })
}

/**
 * Puts the shared "Measure at" choice back on the outer face, so a test that picks the inner face
 * leaves nothing behind for the next test, whatever the runner does about file isolation.
 */
export function resetBayMeasureFace(): void {
  chooseBayMeasureFace('outer')
}

/** The one bay of the session, as it is stored now. */
export function storedBay(session: EditorSession): Bay | undefined {
  return session.getProject().floors[0]?.bays?.[0]
}

/** Types the entry into the labeled field and commits it with Enter. */
export async function enter(label: string, entry: string): Promise<void> {
  const user = userEvent.setup()
  const field = screen.getByLabelText(label)
  await user.clear(field)
  await user.type(field, `${entry}{Enter}`)
}

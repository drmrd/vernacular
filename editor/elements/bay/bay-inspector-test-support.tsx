import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { BAY_KIND_ID, type Bay } from '../../../core'
import {
  HOUSE_FLOOR_ID,
  houseFloor,
  houseProject,
  southBay,
} from '../../../core/bay/bay-house-test-support'
import type { EditorSession } from '../../../bridge'
import { renderElementInspector } from '../element-editor-test-support'
import { bayEditor } from './bay-editor'
import { chooseBayMeasureFace } from './bay-measure-face-store'

export const BAY_REF = { kind: BAY_KIND_ID, id: 'bay-1' }

/** The accessible name of the button that keeps the two sides of a canted bay equal. */
export const LOCK_NAME = 'Keep both sides equal'

export function lockButton(): HTMLElement {
  return screen.getByRole('button', { name: LOCK_NAME })
}

/** The inspector of the bay in the middle of the south wall of the sample house, on a live session. */
export function renderBayInspector(bay: Bay = southBay()): { session: EditorSession } {
  return renderElementInspector(bayEditor, {
    project: houseProject(houseFloor([bay])),
    element: BAY_REF,
    activeFloorId: HOUSE_FLOOR_ID,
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

import { screen, within } from '@testing-library/react'
import { ROOF_KIND_ID, type Project } from '../../../core'
import { GROUND_FLOOR_ID } from '../../../core/roof/sides-against-walls-test-support'
import { renderElementInspector } from '../element-editor-test-support'
import { roofEditor } from './roof-editor'

export {
  BAY_CORNERS,
  HOUSE_CORNERS,
  LAST_EAVE_REASON,
  WING_CORNERS,
  projectWithRoof,
  roofOfKinds,
} from './roof-wall-sides-model-test-support'
export const ROOF_ID = 'roof-1'
export const WALL_SIDES_GROUP = 'Against a wall'

/** The roof inspector over the project, with the roof selected. */
export function renderWallSides(project: Project) {
  return renderElementInspector(roofEditor, {
    project,
    element: { kind: ROOF_KIND_ID, id: ROOF_ID },
    activeFloorId: GROUND_FLOOR_ID,
  })
}

export function wallSidesGroup(): HTMLElement {
  return screen.getByRole('group', { name: WALL_SIDES_GROUP })
}

export function sideCheckbox(name: string): HTMLElement {
  return within(wallSidesGroup()).getByRole('checkbox', { name })
}

/** The checkboxes of the group, in the order the page lists them. */
export function sideCheckboxes(): HTMLElement[] {
  return within(wallSidesGroup()).getAllByRole('checkbox')
}

export function pressedForms(): string[] {
  return within(screen.getByRole('group', { name: 'Form' }))
    .getAllByRole('button')
    .filter((button) => button.getAttribute('aria-pressed') === 'true')
    .map((button) => button.textContent ?? '')
}

export function storedKinds(project: Project): string[] {
  const floor = project.floors.find((candidate) => candidate.id === GROUND_FLOOR_ID)
  return (floor?.roofs?.[0]?.outline ?? []).map((edge) => edge.kind)
}

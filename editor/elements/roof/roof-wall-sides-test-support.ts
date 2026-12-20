import { screen, within } from '@testing-library/react'
import { ROOF_KIND_ID, type Point, type Project, type Roof, type RoofEdgeKind } from '../../../core'
import {
  at,
  GROUND_FLOOR_ID,
  roofOver,
  twoStoryBlock,
} from '../../../core/roof/sides-against-walls-test-support'
import { BAY_CORNERS, WING_CORNERS } from './roof-tool-sides-test-support'
import { renderElementInspector } from '../element-editor-test-support'
import { roofEditor } from './roof-editor'

const HOUSE_EAST_MM = 4000
const HOUSE_SHOULDER_MM = 2000
const HOUSE_RIDGE_MM = 2500

export { BAY_CORNERS, WING_CORNERS }
export const ROOF_ID = 'roof-1'
export const WALL_SIDES_GROUP = 'Against a wall'
export const LAST_EAVE_REASON = 'A roof needs at least one eave'

/** A house-shaped outline whose two upper sides both face north. */
export const HOUSE_CORNERS: readonly Point[] = [
  at(0, 0),
  at(HOUSE_EAST_MM, 0),
  at(HOUSE_EAST_MM, HOUSE_SHOULDER_MM),
  at(HOUSE_EAST_MM / 2, HOUSE_RIDGE_MM),
  at(0, HOUSE_SHOULDER_MM),
]

/** The corners with the given kind on the side that starts at each one. */
export function roofOfKinds(corners: readonly Point[], kinds: readonly RoofEdgeKind[]): Roof {
  const roof = roofOver(corners)
  return { ...roof, outline: roof.outline.map((edge, index) => ({ ...edge, kind: kinds[index]! })) }
}

export function projectWithRoof(roof: Roof, northBearing?: number): Project {
  const project = twoStoryBlock()
  return {
    ...project,
    floors: project.floors.map((floor) =>
      floor.id === GROUND_FLOOR_ID ? { ...floor, roofs: [roof] } : floor,
    ),
    ...(northBearing === undefined ? {} : { site: { northBearing } }),
  }
}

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

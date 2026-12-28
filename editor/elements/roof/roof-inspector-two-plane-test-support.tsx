import { expect } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  ROOF_KIND_ID,
  checkedRoof,
  createEmptyProject,
  createFloor,
  type PeriodId,
  type Project,
  type Roof,
  type RoofEdgeKind,
  type UnitSystem,
} from '../../../core'
import { renderElementInspector } from '../element-editor-test-support'
import { roofEditor } from './roof-editor'

export const UPPER_FLOOR_ID = 'upper'

interface SceneOptions {
  period?: PeriodId
  units?: UnitSystem
  /** A period of the upper floor's own, which wins over the period of the project. */
  floorPeriod?: PeriodId
  /** Roofs on the same floor as the roof, such as a wing that covers part of it. */
  otherRoofs?: Roof[]
}

/** A project whose upper floor holds the roof, in a period and a unit system. */
export function projectWithRoof(
  roof: Roof,
  { period = 'edwardian', units = 'metric', floorPeriod, otherRoofs = [] }: SceneOptions = {},
): Project {
  const project = createEmptyProject({ name: 'T', units, period, appVersion: '0.0.0' })
  const upper = createFloor('Upper', { id: UPPER_FLOOR_ID })
  project.floors = [
    createFloor('Ground', { id: 'ground' }),
    {
      ...upper,
      roofs: [roof, ...otherRoofs],
      ...(floorPeriod === undefined ? {} : { periodOverride: floorPeriod }),
    },
  ]
  return project
}

/** Renders the roof inspector for the roof on a live session, so a test can undo what it does. */
export function renderRoofInspector(roof: Roof, options: SceneOptions = {}) {
  return renderElementInspector(roofEditor, {
    project: projectWithRoof(roof, options),
    element: { kind: ROOF_KIND_ID, id: roof.id },
    activeFloorId: UPPER_FLOOR_ID,
  })
}

/** The roof as the project stores it now. */
export function storedRoof(project: Project): Roof | undefined {
  return project.floors.find((floor) => floor.id === UPPER_FLOOR_ID)?.roofs?.[0]
}

/** The kinds of the sides of the inspected roof, in the order of its outline. */
export function storedKinds(project: Project): RoofEdgeKind[] {
  return (storedRoof(project)?.outline ?? []).map((edge) => edge.kind)
}

export function formGroup() {
  return screen.getByRole('group', { name: 'Form' })
}

/** Presses the button of the Form picker that has this name. */
export async function chooseForm(name: string) {
  const user = userEvent.setup()
  await user.click(within(formGroup()).getByRole('button', { name }))
}

export function formLabels(): (string | null)[] {
  return within(formGroup())
    .getAllByRole('button')
    .map((button) => button.textContent)
}

export function pressedForms(): (string | null)[] {
  return within(formGroup())
    .getAllByRole('button')
    .filter((button) => button.getAttribute('aria-pressed') === 'true')
    .map((button) => button.textContent)
}

/** What the status lines of the inspector say; a region that stands empty says nothing. */
export function statusLines(): string[] {
  return screen
    .queryAllByRole('status')
    .map((region) => region.textContent)
    .filter((text) => text !== '')
}

/** The sentence the roof rules give for a refused roof, which the inspector shows at the field. */
export function ruleSentenceFor(refused: Roof): string {
  try {
    checkedRoof(refused)
  } catch (error) {
    if (error instanceof Error) return error.message
  }
  throw new Error('The roof rules accepted the roof')
}

/** Expects the Form picker to show this form as pressed, and no "Mixed". */
export function expectPressed(form: string) {
  expect(pressedForms()).toEqual([form])
  expect(screen.queryByText('Mixed')).not.toBeInTheDocument()
}

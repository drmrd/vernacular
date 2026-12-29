// Test-only support for the suites of the areas in the room inspector.
import { screen, within } from '@testing-library/react'
import type { FinishRegion, Project } from '../../../core'
import { twoRoomProject } from '../../../core/commands/testing/room-finish-fixtures'
import { typingUser } from '../../plan/live-field-test-support'
import { button } from '../../plan/room-finish-section-test-support'
import { renderWithRoomSelected } from './room-inspector-walls-test-support'

export const CEILING_MM = 2400

/** The two room house with ceilings of a round height. */
export function twoRoomsWithRoundCeilings(): Project {
  const project = twoRoomProject()
  const floors = project.floors.map((floor) => ({ ...floor, defaultCeilingHeight: CEILING_MM }))
  return { ...project, floors }
}

export async function click(element: HTMLElement): Promise<void> {
  await typingUser().click(element)
}

/** The inspector with the left room selected and "An area" chosen for its walls. */
export async function renderOnAreas(
  project: Project = twoRoomProject(),
  options: { planLiveRegion?: boolean } = {},
) {
  const rendered = renderWithRoomSelected(project, options)
  await click(button('Walls'))
  await click(button('An area'))
  return rendered
}

export async function addArea(shape: 'Wainscot' | 'Frieze' | 'Stripe'): Promise<void> {
  await click(button('Add an area'))
  await click(screen.getByRole('menuitem', { name: new RegExp(`^${shape}`) }))
}

/** The row of an area, which the buttons that move or remove it do not match. */
export function areaRow(name: string): HTMLElement {
  return screen.getByRole('button', { name: new RegExp(`^${name}`) })
}

export function areaRowIfAny(name: string): HTMLElement | null {
  return screen.queryByRole('button', { name: new RegExp(`^${name}`) })
}

export function regionsOf(project: Project): readonly FinishRegion[] {
  return project.finishRegions ?? []
}

export function onlyRegion(project: Project): FinishRegion {
  const [region, ...others] = regionsOf(project)
  if (region === undefined || others.length > 0) throw new Error('expected one region')
  return region
}

export function chooseRadio(group: string, name: string): Promise<void> {
  const radios = within(screen.getByRole('group', { name: group }))
  return click(radios.getByRole('radio', { name }))
}

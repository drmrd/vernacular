// Test-only support for the suites of the Finish section of a bay, read through its inspector.
import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { surfaceKey, type Bay, type Project, type SurfaceRef } from '../../../core'
import { southBay } from '../../../core/bay/bay-house-test-support'
import { renderBayInspector, selectBay } from './bay-inspector-test-support'

const facetSwitch = () => within(screen.getByRole('group', { name: 'Bay facet' }))
const textOf = (element: HTMLElement) => element.textContent

export const facetOption = (name: string): HTMLElement =>
  facetSwitch().getByRole('button', { name })

export const facetNames = () => facetSwitch().getAllByRole('button').map(textOf)

export const pressedFacet = () =>
  facetSwitch().queryAllByRole('button', { pressed: true }).map(textOf)

export const finishLabel = () => screen.queryByText('Finish', { selector: '.ds-section-label' })

export const press = (element: HTMLElement) => userEvent.setup().click(element)

export const choose = (cladding: string) => press(screen.getByRole('radio', { name: cladding }))

/** The pattern that each painted surface has. */
const patternsOf = (paint: Project['paint']) =>
  Object.fromEntries(
    Object.entries(paint ?? {}).map(([key, treatment]) => [
      key,
      treatment.kind === 'pattern' ? treatment.patternId : treatment.kind,
    ]),
  )

/** What `stored` gives when each of these surfaces has its pattern and no other is painted. */
export const patterns = (...entries: [SurfaceRef, string][]) =>
  Object.fromEntries(entries.map(([ref, pattern]) => [surfaceKey(ref), pattern]))

/** The inspector of the bay with what a test reads from its session and its active surface. */
export function renderSection(bay: Bay = southBay(), paint?: Project['paint']) {
  const scene = renderBayInspector(bay, paint)
  const { session, surfaceSelection } = scene
  return {
    ...scene,
    stored: () => patternsOf(session.getProject().paint),
    active: () => surfaceSelection.getActiveSurface(),
    clickInThreeD: (surface: SurfaceRef) => act(() => surfaceSelection.select(surface)),
    undo: () => act(() => void session.undo()),
  }
}

/** The section of a bay that was selected in the app, on a bare story or a clad one. */
export function renderSelected(paint?: Project['paint']) {
  const section = renderSection(southBay(), paint)
  selectBay(section)
  return section
}

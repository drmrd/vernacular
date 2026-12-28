// Test-only support for the suites of the Finish section of a bay, read through its inspector.
import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  addWall,
  exteriorRegionRef,
  facetWallId,
  storyExteriorRef,
  surfaceKey,
  type Bay,
  type Floor,
  type Project,
  type SurfaceRef,
} from '../../../core'
import {
  HOUSE_FLOOR_ID,
  houseFloor,
  houseWall,
  houseWalls,
  southBay,
} from '../../../core/bay/bay-house-test-support'
import type { EditorSession } from '../../../session'
import { claddingOf, paintOf } from '../../paint/cladding-values-fixtures-test-support'
import { renderBayInspector, selectBay } from './bay-inspector-test-support'

/** The indexes of the three facets of the sample bay, which count from the start of its wall. */
export const RIGHT = 0
export const FRONT = 1
export const LEFT = 2

export const outsideOf = (index: number) => exteriorRegionRef(facetWallId('bay-1', index), 'right')
export const wholeOutsideOf = (index: number): SurfaceRef => ({
  kind: 'wall-face',
  wallId: facetWallId('bay-1', index),
  side: 'right',
})
export const STORY = storyExteriorRef(HOUSE_FLOOR_ID)
export const CLAD_STORY = paintOf([STORY, claddingOf('clapboard')])

/** The sample bay on a wall that stands alone, so both sides of each facet are outdoors. */
export const GARDEN_WALL_FLOOR = houseFloor([southBay()], { walls: houseWalls().slice(0, 1) })

/** A room built against the south wall, round the left side of the sample bay alone. */
export const NEIGHBOR_ROOM = [
  houseWall('next-west', { x: 4600, y: -600 }, { x: 4600, y: -1200 }),
  houseWall('next-south', { x: 4600, y: -1200 }, { x: 6000, y: -1200 }),
  houseWall('next-east', { x: 6000, y: -1200 }, { x: 6000, y: 0 }),
]

/** A room built against the south wall that meets the front of the sample bay in its middle. */
export const HALF_ROOM = [
  houseWall('half-west', { x: 4000, y: -600 }, { x: 4000, y: -1200 }),
  houseWall('half-south', { x: 4000, y: -1200 }, { x: 6000, y: -1200 }),
  houseWall('half-east', { x: 6000, y: -1200 }, { x: 6000, y: 0 }),
]

/** A room built against the south wall, round the whole sample bay. */
export const SHED = [
  houseWall('shed-west', { x: 2000, y: 0 }, { x: 2000, y: -2000 }),
  houseWall('shed-south', { x: 2000, y: -2000 }, { x: 6000, y: -2000 }),
  houseWall('shed-east', { x: 6000, y: -2000 }, { x: 6000, y: 0 }),
]

/** Draws the walls of a room on the floor of the sample house, all in one update of the screen. */
export const drawWalls = (session: EditorSession, walls: typeof SHED) =>
  act(() => {
    for (const { start, end } of walls) session.dispatch(addWall(HOUSE_FLOOR_ID, start, end))
  })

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
export function renderSection(bay: Bay = southBay(), paint?: Project['paint'], floor?: Floor) {
  const scene = renderBayInspector(bay, paint, floor)
  const { session, surfaceSelection } = scene
  return {
    ...scene,
    stored: () => patternsOf(session.getProject().paint),
    active: () => surfaceSelection.getActiveSurface(),
    highlighted: () => surfaceSelection.getHighlightedSurface(),
    clickInThreeD: (surface: SurfaceRef) => act(() => surfaceSelection.select(surface)),
    undo: () => act(() => void session.undo()),
  }
}

/** The section of a bay that was selected in the app, on a bare story or a clad one. */
export function renderSelected(paint?: Project['paint'], floor?: Floor) {
  const section = renderSection(southBay(), paint, floor)
  selectBay(section)
  return section
}

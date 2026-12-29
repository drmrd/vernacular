import { act, cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import {
  colorFromHex,
  exteriorRegionRef,
  solidTreatment,
  storyExteriorRef,
  surfaceKey,
  type Project,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../../core'
import { HOUSE_FLOOR_ID, southBay } from '../../core/bay/bay-house-test-support'
import {
  LEFT_POINT,
  RIGHT_POINT,
  twoRoomProject,
} from '../../core/commands/testing/room-finish-fixtures'
import { GROUND_FLOOR_ID } from '../../core/commands/testing/room-record-fixtures'
import { renderBayInspector } from '../elements/bay/bay-inspector-test-support'
import { renderWithRoomSelected } from '../elements/room/room-inspector-walls-test-support'
import { LEFT_SIDE, inspectPartition } from '../elements/wall/wall-inspector-coverings-test-support'
import { inspect, storyProject, whole } from '../elements/wall/wall-inspector-live-test-support'
import { claddingOf, paintOf } from '../paint/cladding-values-fixtures-test-support'
import { expectInOrder } from './document-order-test-support'
import {
  ALL_WALLS,
  FOLLOWS_ITS_ROOM,
  FOLLOWS_ITS_ROOMS,
  KEEPS_ITS_OWN,
  ROOMS_DIFFER,
  RUNS_ALONG_TWO_ROOMS,
  THIS_WALL,
  painted,
  sameAsTheRoomButton,
  wallsOfRoomAt,
} from './indoor-wall-test-support'
import { button } from './room-finish-section-test-support'
import { option, scopeOption } from './wall-finish-section-outside-fixtures-test-support'

afterEach(cleanup)

const STORY = storyExteriorRef(HOUSE_FLOOR_ID)
const SOUTH = exteriorRegionRef('south', 'right')
const NORTH = exteriorRegionRef('north', 'right')
const SOUTH_INSIDE = whole('south', 'left')
const MAROON = solidTreatment(colorFromHex('#6e2b2b'), 'matte')
const NAVY = solidTreatment(colorFromHex('#1f2a44'), 'matte')

const inClapboard = (...refs: SurfaceRef[]) =>
  paintOf(...refs.map((ref): [SurfaceRef, SurfaceTreatment] => [ref, claddingOf('clapboard')]))

const TWO_OWN_CLADDINGS = '2 walls have their own cladding.'
const RUNS_AND_KEEPS = `${KEEPS_ITS_OWN} ${RUNS_ALONG_TWO_ROOMS}`

/** The status line of the Finish section, which a test holds on to from its first step. */
function finishStatus() {
  const label = screen.getByText('Finish', { selector: '.ds-section-label' })
  const section = within(label.closest('section')!)
  const line = section.getByRole('status')
  expect(line).toHaveClass('finish-section__status')
  const expectText = (text: string): void => {
    expect(line).toBeInTheDocument()
    expect(line.textContent).toBe(text)
  }
  const expectAlone = (): void => {
    const lines = section.getAllByRole('status')
    expect(lines).toHaveLength(1)
    expect(lines[0]).toBe(line)
  }
  return { line, expectText, expectAlone }
}

/** The line comes after "Applies to" and before the pickers of a cladding. */
function expectBetweenSwitchAndPickers(line: HTMLElement): void {
  const appliesTo = screen.getByRole('group', { name: 'Applies to' })
  const picker = screen.getByRole('radio', { name: 'Clapboard siding' })
  expectInOrder([appliesTo, line, picker])
}

/** The south wall of the sample house, with it, the north wall, and their story clad. */
function inspectCladSouth() {
  const paint = inClapboard(STORY, SOUTH, NORTH)
  const rendered = inspect('south', { ...storyProject(), paint })
  return { ...rendered, user: userEvent.setup(), status: finishStatus() }
}

describe('the status line of the Finish section of a wall, outside', () => {
  it('counts the walls with their own cladding under "This story" alone', async () => {
    const { session, user, status } = inspectCladSouth()
    status.expectText('')

    await user.click(scopeOption('This story'))
    status.expectText(TWO_OWN_CLADDINGS)
    expectBetweenSwitchAndPickers(status.line)

    await user.click(button("Reset the walls to the story's cladding"))
    status.expectText('')

    act(() => void session.undo())
    status.expectText(TWO_OWN_CLADDINGS)
    status.expectAlone()
  })

  it('stays on the page from the outside of the wall to its inside and back', async () => {
    const { user, status } = inspectCladSouth()
    await user.click(scopeOption('This story'))

    await user.click(option('A'))
    status.expectText(RUNS_ALONG_TWO_ROOMS)

    await user.click(scopeOption(THIS_WALL))
    status.expectText('')

    await user.click(option('Outside'))
    status.expectText('')

    await user.click(scopeOption('This story'))
    status.expectText(TWO_OWN_CLADDINGS)
    status.expectAlone()
  })

  it('is empty while the areas of the outside face are shown', async () => {
    const { user, status } = inspectCladSouth()
    await user.click(scopeOption('This story'))
    status.expectText(TWO_OWN_CLADDINGS)

    await user.click(scopeOption('An area'))
    status.expectText('')

    await user.click(scopeOption('This story'))
    status.expectText(TWO_OWN_CLADDINGS)
    status.expectAlone()
  })
})

describe('the status line of the Finish section of a wall, inside', () => {
  it('says whether the wall keeps its own finish or shows that of its room', async () => {
    const project = painted(
      twoRoomProject(),
      [wallsOfRoomAt(LEFT_POINT), MAROON],
      [() => LEFT_SIDE, NAVY],
    )
    const user = userEvent.setup()
    inspectPartition(project)
    const status = finishStatus()

    await user.click(option('A'))
    await user.click(scopeOption(THIS_WALL))
    status.expectText('')

    await user.click(scopeOption(ALL_WALLS))
    status.expectText(KEEPS_ITS_OWN)

    await user.click(sameAsTheRoomButton())
    status.expectText('')

    await user.click(scopeOption(THIS_WALL))
    status.expectText(FOLLOWS_ITS_ROOM)
    status.expectAlone()
  })

  it('says two things about a side in one text', async () => {
    const paint = { [surfaceKey(SOUTH_INSIDE)]: MAROON }
    const user = userEvent.setup()
    inspect('south', { ...storyProject(), paint })
    const status = finishStatus()

    await user.click(option('A'))
    await user.click(scopeOption(ALL_WALLS))

    status.expectText(RUNS_AND_KEEPS)
    status.expectAlone()
  })

  it.each([
    { rooms: 'different colors', right: NAVY, says: ROOMS_DIFFER },
    { rooms: 'one color', right: MAROON, says: FOLLOWS_ITS_ROOMS },
  ])('speaks of two rooms with $rooms along the wall', async ({ right, says }) => {
    const project: Project = painted(
      twoRoomProject(),
      [wallsOfRoomAt(LEFT_POINT), MAROON],
      [wallsOfRoomAt(RIGHT_POINT), right],
    )
    const user = userEvent.setup()
    inspect('g-south', project, GROUND_FLOOR_ID)
    const status = finishStatus()

    await user.click(option('A'))
    await user.click(scopeOption(THIS_WALL))

    status.expectText(says)
    status.expectAlone()
  })

  it('is empty while the areas of a face are shown', async () => {
    const user = userEvent.setup()
    inspect('south', storyProject())
    const status = finishStatus()
    await user.click(option('A'))
    status.expectText(RUNS_ALONG_TWO_ROOMS)

    await user.click(scopeOption('An area'))
    status.expectText('')

    await user.click(scopeOption(ALL_WALLS))
    status.expectText(RUNS_ALONG_TWO_ROOMS)
    status.expectAlone()
  })
})

describe('the status line of the Finish section of a bay', () => {
  it('counts the walls with their own cladding under "This story" alone', async () => {
    const user = userEvent.setup()
    renderBayInspector(southBay(), inClapboard(STORY, NORTH))
    const status = finishStatus()
    status.expectText('1 wall has its own cladding.')
    expectBetweenSwitchAndPickers(status.line)

    await user.click(scopeOption('This facet'))

    status.expectText('')
    status.expectAlone()
  })
})

describe('the status line of the Finish section of a room', () => {
  const OWN_FACE = surfaceKey(whole(`${GROUND_FLOOR_ID}-west`, 'left'))
  const ONE_KEEPS = '1 wall face keeps its own finish.'

  it('counts the wall faces with their own finish under "Walls" alone', async () => {
    const user = userEvent.setup()
    const project = { ...twoRoomProject(), paint: { [OWN_FACE]: MAROON } }
    const { session } = renderWithRoomSelected(project)
    const status = finishStatus()
    status.expectText('')

    await user.click(button('Walls'))
    status.expectText(ONE_KEEPS)
    expectInOrder([
      screen.getByText('For one wall, select the wall and choose This wall.'),
      status.line,
      button('Reset them'),
    ])

    await user.click(button('Reset them'))
    status.expectText('')

    act(() => void session.undo())
    status.expectText(ONE_KEEPS)

    await user.click(button('An area'))
    status.expectText('')

    await user.click(button('Ceiling'))
    status.expectText('')
    status.expectAlone()
  })
})

import { act, cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  OPENING_KIND_ID,
  createEmptyProject,
  createFloor,
  createOpening,
  createWall,
  setFloorCeilingHeight,
  type Project,
} from '../../core'
import { renderElementInspector } from '../elements/element-editor-test-support'
import { openingEditor } from '../elements/opening/opening-editor'
import {
  HEIGHT_MM,
  buildOpening,
  buildOpeningOfType,
  renderInspector,
} from './opening-inspector-test-support'

afterEach(cleanup)

const NOTE = 'The head is above the top of the wall, so the opening is cut off there.'
const LOW_WALL_MM = 2000

const field = (label: string) => screen.getByLabelText(label)

/** A window whose sill and height are each below a wall of 2438, but not their sum. */
const highWindow = () => ({
  ...buildOpeningOfType('double-hung-window', 1200),
  height: 1500,
})

describe('the note on an opening whose head is above the wall', () => {
  it('describes the Height field, and no other field', () => {
    renderInspector(vi.fn(), 'metric', { wallHeightMm: LOW_WALL_MM })

    expect(field('Height')).toHaveAccessibleDescription(NOTE)
    expect(field('Width')).not.toHaveAccessibleDescription()
    expect(field('Sill height')).not.toHaveAccessibleDescription()
  })

  it.each([
    { what: 'a head 1 mm above the wall top', opening: buildOpening(), wall: HEIGHT_MM - 1 },
    { what: 'a sill and a height that pass it together', opening: highWindow(), wall: 2438 },
  ])('is shown for $what', ({ opening, wall }) => {
    renderInspector(vi.fn(), 'metric', { opening, wallHeightMm: wall })

    expect(field('Height')).toHaveAccessibleDescription(NOTE)
  })

  it.each([
    { what: 'a head exactly at the wall top', overrides: { wallHeightMm: HEIGHT_MM } },
    { what: 'an inspector that is given no wall height', overrides: {} },
  ])('is not shown for $what', ({ overrides }) => {
    renderInspector(vi.fn(), 'metric', overrides)

    expect(field('Height')).not.toHaveAccessibleDescription()
  })

  it('gives way to the refusal of a height fraction chip', async () => {
    const refusal = 'The sample refusal.'
    const dispatch = vi.fn(() => ({ status: 'rejected', rejection: { message: refusal } }))
    const user = userEvent.setup()
    renderInspector(dispatch, 'imperial', { wallHeightMm: LOW_WALL_MM })
    expect(field('Height')).toHaveAccessibleDescription(NOTE)

    const chips = screen.getByRole('list', { name: /fraction chips for height/i })
    await user.click(within(chips).getByRole('button', { name: /1\/2/ }))

    expect(field('Height')).toHaveAccessibleDescription(refusal)
  })
})

/** An invented plan of one long wall with a door of the usual height on it. */
function projectWithDoor(wallHeightMm?: number): Project {
  const project = createEmptyProject({
    name: 'Sample plan',
    units: 'metric',
    period: 'modern',
    appVersion: '0.0.0',
  })
  const wall = createWall({ x: 0, y: 0 }, { x: 8000, y: 0 }, { id: 'south' })
  const door = createOpening({
    id: 'door',
    type: 'single-swing-door',
    hostWallId: wall.id,
    position: 2000,
    width: 813,
    height: HEIGHT_MM,
  })
  const floor = createFloor('Ground', {
    id: 'ground',
    walls: [wall],
    ...(wallHeightMm === undefined ? {} : { defaultCeilingHeight: wallHeightMm }),
  })
  project.floors = [{ ...floor, openings: [door] }]
  return project
}

const showDoor = (wallHeightMm?: number) =>
  renderElementInspector(openingEditor, {
    project: projectWithDoor(wallHeightMm),
    element: { kind: OPENING_KIND_ID, id: 'door' },
  })

describe('the note in the inspector of a selected opening', () => {
  it('appears when the ceiling of the story is lowered under the head', () => {
    const { session } = showDoor()
    expect(field('Height')).not.toHaveAccessibleDescription()

    act(() => {
      session.dispatch(setFloorCeilingHeight('ground', LOW_WALL_MM))
    })

    expect(field('Height')).toHaveAccessibleDescription(NOTE)
  })

  it('leaves the width notice as it is', async () => {
    const user = userEvent.setup()
    showDoor(LOW_WALL_MM)

    await user.clear(field('Width'))
    await user.type(field('Width'), '9{Enter}')

    expect(field('Width')).toHaveAccessibleDescription(
      'Limited to 8.00 m by the length of this wall.',
    )
    expect(field('Height')).toHaveAccessibleDescription(NOTE)
  })
})

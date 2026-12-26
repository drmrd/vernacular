import { act, cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import {
  OPENING_KIND_ID,
  createEmptyProject,
  createFloor,
  createOpening,
  createWall,
  moveOpening,
  resizeOpening,
  setOpeningType,
  type Opening,
  type Project,
} from '../../core'
import { renderElementInspector } from '../elements/element-editor-test-support'
import { openingEditor } from '../elements/opening/opening-editor'

afterEach(cleanup)

const DOOR_ID = 'door'
const DOOR_WIDTH_MM = 762
const NARROWER_WIDTH_MM = 736.6
const REFUSAL = `Limited to 2'6 1/4" by the neighboring openings on this wall.`

function doorOver(id: string, from: number, to: number): Opening {
  return createOpening({
    id,
    type: 'single-swing-door',
    hostWallId: 'south',
    position: (from + to) / 2,
    width: to - from,
  })
}

/** An invented plan: a 30 inch door between neighbors with 30 1/4 inches between them. */
function buildProject(): Project {
  const project = createEmptyProject({
    name: 'Sample plan',
    units: 'imperial',
    period: 'modern',
    appVersion: '0.0.0',
  })
  const wall = createWall({ x: 0, y: 0 }, { x: 8000, y: 0 }, { id: 'south' })
  const door = doorOver(DOOR_ID, 619, 619 + DOOR_WIDTH_MM)
  const openings = [door, doorOver('west', 0, 618), doorOver('east', 1386.35, 2300)]
  project.floors = [{ ...createFloor('Ground', { id: 'ground', walls: [wall] }), openings }]
  return project
}

async function showRefusedChip() {
  const user = userEvent.setup()
  const { session } = renderElementInspector(openingEditor, {
    project: buildProject(),
    element: { kind: OPENING_KIND_ID, id: DOOR_ID },
  })
  const chips = screen.getByRole('list', { name: /fraction chips for width/i })
  await user.click(within(chips).getByRole('button', { name: 'Set fraction to 1/2 inch' }))
  expect(screen.getByLabelText('Width')).toHaveAccessibleDescription(REFUSAL)
  return { session }
}

function narrowDoor(session: Awaited<ReturnType<typeof showRefusedChip>>['session']): void {
  const door = session.getProject().floors[0]!.openings[0]!
  const size = { width: NARROWER_WIDTH_MM, height: door.height, sillHeight: door.sillHeight }
  act(() => session.dispatch(resizeOpening('ground', DOOR_ID, size)))
}

function expectNoRefusal(): void {
  expect(screen.getByLabelText('Width')).not.toHaveAccessibleDescription()
  expect(screen.getByLabelText('Width')).not.toHaveAttribute('aria-invalid', 'true')
}

describe('the sentence of a refused fraction chip', () => {
  it('goes when the opening gets another width', async () => {
    const { session } = await showRefusedChip()

    narrowDoor(session)

    expectNoRefusal()
  })

  it('goes when the opening gets another type', async () => {
    const { session } = await showRefusedChip()

    act(() => session.dispatch(setOpeningType('ground', DOOR_ID, 'pocket-door')))

    expectNoRefusal()
  })

  it('does not come back when the change is undone', async () => {
    const { session } = await showRefusedChip()
    narrowDoor(session)

    act(() => session.undo())

    expectNoRefusal()
  })

  it('goes when the opening moves along its wall', async () => {
    const { session } = await showRefusedChip()

    act(() => session.dispatch(moveOpening('ground', DOOR_ID, 1001)))

    expectNoRefusal()
  })
})

import { cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import {
  OPENING_KIND_ID,
  createEmptyProject,
  createFloor,
  createOpening,
  createWall,
  type Project,
  type UnitSystem,
} from '../../core'
import { renderElementInspector } from '../elements/element-editor-test-support'
import { openingEditor } from '../elements/opening/opening-editor'

afterEach(cleanup)

const DOOR_ID = 'door'
const DOOR_WIDTH_MM = 900
const DOOR_POSITION_MM = 2000

interface Plan {
  width?: number
  units?: UnitSystem
}

/** An invented plan of one long wall with the edited door on it. */
function projectOf({ width = DOOR_WIDTH_MM, units = 'metric' }: Plan): Project {
  const project = createEmptyProject({
    name: 'Sample plan',
    units,
    period: 'modern',
    appVersion: '0.0.0',
  })
  const wall = createWall({ x: 0, y: 0 }, { x: 8000, y: 0 }, { id: 'south' })
  const door = createOpening({
    id: DOOR_ID,
    type: 'single-swing-door',
    hostWallId: wall.id,
    position: DOOR_POSITION_MM,
    width,
  })
  project.floors = [{ ...createFloor('Ground', { id: 'ground', walls: [wall] }), openings: [door] }]
  return project
}

async function typeWidth(plan: Plan, typed: string) {
  const user = userEvent.setup()
  const { session } = renderElementInspector(openingEditor, {
    project: projectOf(plan),
    element: { kind: OPENING_KIND_ID, id: DOOR_ID },
  })
  const widthField = screen.getByLabelText('Width')
  await user.clear(widthField)
  await user.type(widthField, `${typed}{Enter}`)
  return { session, widthField, door: session.getProject().floors[0]!.openings[0]! }
}

const NOT_A_LENGTH = 'Width must be a positive length up to 100 m'

describe('a width typed below the narrowest opening', () => {
  it.each<[string, Plan, string]>([
    ['0', {}, NOT_A_LENGTH],
    ['-0.3', {}, NOT_A_LENGTH],
    ['0.01', {}, 'An opening must be at least 50 mm wide'],
    ['1"', { units: 'imperial' }, 'An opening must be at least 2" wide'],
  ])('of %s is refused at the field, and the door stays', async (typed, plan, sentence) => {
    const { session, widthField, door } = await typeWidth(plan, typed)

    expect([door.width, door.position]).toEqual([DOOR_WIDTH_MM, DOOR_POSITION_MM])
    expect(session.canUndo()).toBe(false)
    expect(widthField).toHaveValue(typed)
    expect(widthField).toHaveAttribute('aria-invalid', 'true')
    expect(widthField).toHaveAccessibleDescription(sentence)
  })
})

describe('a width typed for a door stored narrower than the narrowest opening', () => {
  it('is taken when it widens the door', async () => {
    const { door } = await typeWidth({ width: 30 }, '0.04')

    expect(door.width).toBe(40)
  })

  it('is refused when it narrows the door further', async () => {
    const { widthField, door } = await typeWidth({ width: 30 }, '0.02')

    expect(door.width).toBe(30)
    expect(widthField).toHaveAccessibleDescription('An opening must be at least 50 mm wide')
  })
})

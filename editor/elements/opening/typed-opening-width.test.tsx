import { act, cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import {
  OPENING_KIND_ID,
  createEmptyProject,
  createFloor,
  createOpening,
  createWall,
  type Bay,
  type Opening,
  type Project,
} from '../../../core'
import { sampleBay } from '../../../core/bay/bay-test-support'
import { renderElementInspector } from '../element-editor-test-support'
import { openingEditor } from './opening-editor'

afterEach(cleanup)

const WALL_ID = 'south'
const WALL_LENGTH_MM = 8000
const DOOR_WIDTH_MM = 813
const HALF_DOOR_MM = DOOR_WIDTH_MM / 2
const DOOR_ID = 'door'

function opening(id: string, position: number, width = DOOR_WIDTH_MM): Opening {
  return createOpening({ id, type: 'single-swing-door', hostWallId: WALL_ID, position, width })
}

interface Plan {
  /** Where the edited door stands. */
  position: number
  neighbors?: Opening[]
  bays?: Bay[]
}

/** An invented metric plan with one wall, so a bare number typed in a field is read as meters. */
function projectOf({ position, neighbors = [], bays = [] }: Plan): Project {
  const project = createEmptyProject({
    name: 'Sample plan',
    units: 'metric',
    period: 'modern',
    appVersion: '0.0.0',
  })
  const wall = createWall({ x: 0, y: 0 }, { x: WALL_LENGTH_MM, y: 0 }, { id: WALL_ID })
  const floor = createFloor('Ground', { id: 'ground', walls: [wall] })
  project.floors = [{ ...floor, openings: [opening(DOOR_ID, position), ...neighbors], bays }]
  return project
}

async function typeWidth(plan: Plan, meters: string) {
  const user = userEvent.setup()
  const { session } = renderElementInspector(openingEditor, {
    project: projectOf(plan),
    element: { kind: OPENING_KIND_ID, id: DOOR_ID },
  })
  const field = screen.getByLabelText('Width')
  await user.clear(field)
  await user.type(field, `${meters}{Enter}`)
  const door = () => session.getProject().floors[0]!.openings[0]!
  return { session, door, field }
}

describe('a typed width that would pass a wall end', () => {
  it.each([
    ['start', HALF_DOOR_MM, 450],
    ['end', WALL_LENGTH_MM - HALF_DOOR_MM, WALL_LENGTH_MM - 450],
  ])(
    'keeps a door that is flush with the %s of its wall flush with it',
    async (_end, position, slid) => {
      const { door } = await typeWidth({ position }, '0.9')

      expect([door().width, door().position]).toEqual([900, slid])
    },
  )

  it('slides the door no farther than the wall end asks for', async () => {
    const { door } = await typeWidth({ position: 600 }, '3')

    expect([door().width, door().position]).toEqual([3000, 1500])
  })

  it('takes one undo step for the width and the slide together', async () => {
    const { session, door } = await typeWidth({ position: HALF_DOOR_MM }, '0.9')

    expect(door().width).toBe(900)

    act(() => session.undo())

    expect([door().width, door().position]).toEqual([DOOR_WIDTH_MM, HALF_DOOR_MM])
    expect(session.canUndo()).toBe(false)
  })
})

describe('a typed width that would pass a neighbor', () => {
  // The door stands at 4400. Widened to 1.2 m where it stands, it would cross either neighbor.
  it.each([
    ['before', opening('neighbor', 3450, 900), 4500],
    ['after', opening('neighbor', 5350, 900), 4300],
  ])('slides the door away from a neighbor %s it until they touch', async (_side, near, slid) => {
    const { door } = await typeWidth({ position: 4400, neighbors: [near] }, '1.2')

    expect([door().width, door().position]).toEqual([1200, slid])
  })

  it('slides the door away from a bay on its wall until they touch', async () => {
    const bay = sampleBay({ hostWallId: WALL_ID, position: 3500, width: 1000, depth: 300 })

    const { door } = await typeWidth({ position: 2500, bays: [bay] }, '1.2')

    expect([door().width, door().position]).toEqual([1200, 2400])
  })

  it('fits the door into the room between two neighbors', async () => {
    const neighbors = [opening('west', 1450, 900), opening('east', 3350, 900)]

    const { door } = await typeWidth({ position: 2350, neighbors }, '0.95')

    expect([door().width, door().position]).toEqual([950, 2375])
  })
})

describe('a typed width with room on both sides', () => {
  it('keeps the center of the door where it is', async () => {
    const neighbors = [opening('west', 1450, 900), opening('east', 6550, 900)]

    const { door } = await typeWidth({ position: 4000, neighbors }, '1.5')

    expect([door().width, door().position]).toEqual([1500, 4000])
  })
})

describe('a typed width that no position beside the neighbors has room for', () => {
  it.each([
    [
      'between two neighbors',
      { position: 2400, neighbors: [opening('west', 1450, 900), opening('east', 3350, 900)] },
      '1.2',
    ],
    ['on its wall', { position: 4000 }, '9'],
  ])('is refused %s, and the door stays as it was', async (_where, plan: Plan, meters) => {
    const { session, door, field } = await typeWidth(plan, meters)

    expect([door().width, door().position]).toEqual([DOOR_WIDTH_MM, plan.position])
    expect(session.canUndo()).toBe(false)
    expect(field).toHaveAttribute('aria-invalid', 'true')
    expect(field).toHaveAccessibleDescription(/opening|wall|room/i)
  })
})

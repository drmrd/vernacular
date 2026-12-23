import { cleanup, screen } from '@testing-library/react'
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
  type UnitSystem,
} from '../../../core'
import { sampleBay } from '../../../core/bay/bay-test-support'
import { renderElementInspector } from '../element-editor-test-support'
import { openingEditor } from './opening-editor'

afterEach(cleanup)

const WALL_ID = 'south'
const WALL_LENGTH_MM = 8000
const DOOR_WIDTH_MM = 813
const DOOR_ID = 'door'

function opening(id: string, position: number, width: number): Opening {
  return createOpening({ id, type: 'single-swing-door', hostWallId: WALL_ID, position, width })
}

/** A neighbor of the edited door that takes up this stretch of the wall. */
function neighborOver(id: string, from: number, to: number): Opening {
  return opening(id, (from + to) / 2, to - from)
}

function bayOver(from: number, to: number): Bay {
  return sampleBay({
    hostWallId: WALL_ID,
    position: (from + to) / 2,
    width: to - from,
    depth: 300,
  })
}

interface Plan {
  position: number
  width?: number
  neighbors?: Opening[]
  bays?: Bay[]
  units?: UnitSystem
}

/** An invented plan with one wall, on which the edited door stands. */
function projectOf(plan: Plan): Project {
  const { position, width = DOOR_WIDTH_MM, neighbors = [], bays = [], units = 'metric' } = plan
  const project = createEmptyProject({
    name: 'Sample plan',
    units,
    period: 'modern',
    appVersion: '0.0.0',
  })
  const wall = createWall({ x: 0, y: 0 }, { x: WALL_LENGTH_MM, y: 0 }, { id: WALL_ID })
  const floor = createFloor('Ground', { id: 'ground', walls: [wall] })
  project.floors = [{ ...floor, openings: [opening(DOOR_ID, position, width), ...neighbors], bays }]
  return project
}

function showInspector(plan: Plan) {
  const { session } = renderElementInspector(openingEditor, {
    project: projectOf(plan),
    element: { kind: OPENING_KIND_ID, id: DOOR_ID },
  })
  const door = () => session.getProject().floors[0]!.openings[0]!
  return { session, door, widthField: screen.getByLabelText('Width') }
}

async function typeWidth(field: HTMLElement, typed: string): Promise<void> {
  const user = userEvent.setup()
  await user.clear(field)
  await user.type(field, `${typed}{Enter}`)
}

const WEST = neighborOver('west', 1000, 1900)
const EAST = neighborOver('east', 2900, 3800)

describe('a typed width that does not fit beside the neighbors', () => {
  it.each<[string, Plan, string]>([
    [
      'two openings',
      { position: 2350, neighbors: [WEST, EAST] },
      'Limited to 1.00 m by the neighboring openings on this wall.',
    ],
    [
      'an opening and the end of the wall',
      { position: 900, neighbors: [EAST] },
      'Limited to 2.90 m by a neighboring opening on this wall.',
    ],
    [
      'a bay and the end of the wall',
      { position: 900, bays: [bayOver(3000, 4000)] },
      'Limited to 3.00 m by a neighboring bay on this wall.',
    ],
    [
      'an opening and a bay',
      { position: 2500, neighbors: [WEST], bays: [bayOver(3000, 4000)] },
      'Limited to 1.10 m by a neighboring opening and a neighboring bay on this wall.',
    ],
    [
      'the two ends of the wall',
      { position: 2000 },
      'Limited to 8.00 m by the length of this wall.',
    ],
  ])('names the widest width between %s, and the door stays', async (_what, plan, notice) => {
    const { session, door, widthField } = showInspector(plan)

    await typeWidth(widthField, '9')

    expect([door().width, door().position]).toEqual([DOOR_WIDTH_MM, plan.position])
    expect(session.canUndo()).toBe(false)
    expect(widthField).toHaveAttribute('aria-invalid', 'true')
    expect(widthField).toHaveAccessibleDescription(notice)
  })

  it('takes the width that the notice names', async () => {
    const { door, widthField } = showInspector({ position: 2350, neighbors: [WEST, EAST] })
    await typeWidth(widthField, '9')

    await typeWidth(widthField, '1')

    expect([door().width, door().position]).toEqual([1000, 2400])
  })
})

describe('the widest width in the unit of the project', () => {
  // The free stretch is 1006 mm, or 3 feet 3 and 39/64 inches.
  const narrower = neighborOver('east', 2906, 3800)
  const between = { position: 2350, neighbors: [WEST, narrower] }

  it.each<[UnitSystem, string]>([
    ['metric', 'Limited to 1.00 m by the neighboring openings on this wall.'],
    ['imperial', `Limited to 3'3 1/2" by the neighboring openings on this wall.`],
  ])('is never read as wider than what fits in a %s project', async (units, notice) => {
    const { widthField } = showInspector({ ...between, units })

    await typeWidth(widthField, '20')

    expect(widthField).toHaveAccessibleDescription(notice)
  })
})

describe('an opening that could slide to become wider', () => {
  it('shows no limit while it only fills the wall around its center', () => {
    const { widthField } = showInspector({ position: DOOR_WIDTH_MM / 2 })

    expect(widthField).not.toHaveAccessibleDescription()
  })
})

describe('a fraction chip that asks for a width with no room', () => {
  it('names the widest width, and the door stays', async () => {
    const user = userEvent.setup()
    // The door is 30 inches wide between neighbors with 30 1/4 inches between them.
    const { session, door, widthField } = showInspector({
      position: 1000,
      width: 762,
      units: 'imperial',
      neighbors: [neighborOver('west', 0, 618), neighborOver('east', 1386.35, 2300)],
    })

    const [halfAnInch] = screen.getAllByRole('button', { name: 'Set fraction to 1/2 inch' })
    await user.click(halfAnInch!)

    expect(door().width).toBe(762)
    expect(session.canUndo()).toBe(false)
    expect(widthField).toHaveAccessibleDescription(
      `Limited to 2'6 1/4" by the neighboring openings on this wall.`,
    )
  })
})

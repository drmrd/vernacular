import { act, cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import {
  OPENING_NODE_PREFIX,
  createEmptyProject,
  createFloor,
  createOpening,
  createWall,
  moveWallEndpoint,
  type Opening,
  type Project,
} from '../../core'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { GROUND_FLOOR_ID, mountRoofTool, planNotice } from '../elements/roof/roof-tool-test-support'

afterEach(cleanup)

const WALL_ID = 'south'

const windowAt = (id: string, position: number) =>
  createOpening({ id, type: 'double-hung-window', hostWallId: WALL_ID, position, width: 900 })

const doorAt = (position: number) =>
  createOpening({
    id: 'door',
    type: 'single-swing-door',
    hostWallId: WALL_ID,
    position,
    width: 813,
  })

/** Stored at 5000, and so drawn from 2100 to 3000 on a wall of 3000. */
const WINDOW = windowAt('window', 5000)

/** An invented plan: one wall, since shortened under what it hosts. */
function planWith(openings: Opening[], wallLengthMm: number): Project {
  const project = createEmptyProject({
    name: 'Sample plan',
    units: 'metric',
    period: 'modern',
    appVersion: '0.0.0',
  })
  const wall = createWall({ x: 0, y: 0 }, { x: wallLengthMm, y: 0 }, { id: WALL_ID })
  const floor = createFloor('Ground', { id: GROUND_FLOOR_ID, walls: [wall] })
  project.floors = [{ ...floor, openings }]
  return project
}

function mountSelected(selectedId: string, openings: Opening[], wallLengthMm = 3000) {
  const plan = mountRoofTool({ project: planWith(openings, wallLengthMm), withInspector: true })
  plan.turnSnappingOff()
  act(() => plan.selection.select(elementRefOf(`${OPENING_NODE_PREFIX}${selectedId}`)))
  const stored = () =>
    plan.session.getProject().floors[0]!.openings.find(({ id }) => id === selectedId)!
  return { ...plan, stored }
}

function drag(plan: ReturnType<typeof mountSelected>, from: number, to: number): void {
  plan.pressDown({ x: from, y: 0 })
  plan.dragTo({ x: to, y: 0 })
  plan.release({ x: to, y: 0 })
}

async function typeInto(label: string, typed: string): Promise<HTMLElement> {
  const user = userEvent.setup()
  const field = screen.getByLabelText(label)
  await user.clear(field)
  await user.type(field, `${typed}{Enter}`)
  return field
}

describe('editing a door beside a window that a shortened wall draws', () => {
  const selectedDoor = () => mountSelected('door', [doorAt(1000), WINDOW])

  it('stops a drag of the door at the drawn jamb of the window', () => {
    const plan = selectedDoor()

    drag(plan, 1000, 2800)

    expect(plan.stored().position).toBeCloseTo(2100 - 813 / 2)
    expect(planNotice()).toBeNull()
  })

  it('stops a drag of the door jamb at the drawn jamb of the window', () => {
    const plan = selectedDoor()

    drag(plan, 1000 + 813 / 2, 2800)

    expect(plan.stored().width).toBeCloseTo(2100 - (1000 - 813 / 2))
    expect(planNotice()).toBeNull()
  })

  it('gives the room up to the drawn window for a typed width that does not fit', async () => {
    const plan = selectedDoor()

    const field = await typeInto('Width', '9')

    expect(plan.stored().width).toBe(813)
    expect(field).toHaveAccessibleDescription(
      'Limited to 2.10 m by a neighboring opening on this wall.',
    )
  })
})

describe('a jamb drag of the window that a shortened wall draws', () => {
  it('starts from where the window is drawn', () => {
    const plan = mountSelected('window', [WINDOW])

    drag(plan, 2100, 2300)

    expect(plan.stored().width).toBeCloseTo(700)
    expect(plan.stored().position).toBeCloseTo(2650)
  })
})

/** Two windows that a wall of 2500 draws on one spot, centered at 2050. */
const PILED_UP = [windowAt('west-window', 3000), windowAt('east-window', 4300)]

describe('two windows piled up on a short wall', () => {
  it('can be dragged apart, the one on top first', () => {
    const plan = mountSelected('east-window', PILED_UP, 2500)

    drag(plan, 2050, 500)
    act(() => plan.selection.select(elementRefOf(`${OPENING_NODE_PREFIX}west-window`)))
    drag(plan, 2050, 1600)

    const [west, east] = plan.session.getProject().floors[0]!.openings
    expect(west!.position).toBeCloseTo(1600)
    expect(east!.position).toBeCloseTo(500)
    expect(planNotice()).toBeNull()
  })
})

describe.each(['west-window', 'east-window'])('the %s of two piled up on a short wall', (id) => {
  it('takes a typed narrower width', async () => {
    const plan = mountSelected(id, PILED_UP, 2500)

    await typeInto('Width', '0.5')

    expect(plan.stored().width).toBe(500)
  })

  it('takes a typed height', async () => {
    const plan = mountSelected(id, PILED_UP, 2500)

    await typeInto('Height', '1')

    expect(plan.stored().height).toBe(1000)
  })
})

/** Drags an end of the wall, which lies on the x axis, to `toMm`. */
function moveWallEnd(plan: ReturnType<typeof mountSelected>, end: 'start' | 'end', toMm: number) {
  const command = moveWallEndpoint(GROUND_FLOOR_ID, WALL_ID, end, { x: toMm, y: 0 })
  act(() => void plan.session.dispatch(command))
}

describe('a width typed while a wall of 6000 is short', () => {
  it.each([
    { end: 'end', stored: 5000, shortMm: 3000, longMm: 6000 },
    { end: 'start', stored: 1000, shortMm: 3000, longMm: 0 },
  ] as const)(
    'keeps the place of a window that fits where drawn, after the $end of the wall moves back',
    async ({ end, stored, shortMm, longMm }) => {
      const plan = mountSelected('window', [windowAt('window', stored)], 6000)
      moveWallEnd(plan, end, shortMm)

      await typeInto('Width', '0.8')
      moveWallEnd(plan, end, longMm)

      expect(plan.stored().width).toBe(800)
      expect(plan.stored().position).toBeCloseTo(stored)
    },
  )

  it.each([
    { id: 'west-window', stored: 3000 },
    { id: 'east-window', stored: 4300 },
  ])('keeps the place of the $id of two that the short wall pushes together', async (window) => {
    const openings = [windowAt('west-window', 3000), windowAt('east-window', 4300)]
    const plan = mountSelected(window.id, openings, 6000)
    moveWallEnd(plan, 'end', 2500)

    await typeInto('Width', '0.8')
    moveWallEnd(plan, 'end', 6000)

    expect(plan.stored().width).toBe(800)
    expect(plan.stored().position).toBeCloseTo(window.stored)
  })

  it('moves a window that the wider width does not fit where it is drawn', async () => {
    const plan = mountSelected('window', [WINDOW], 6000)
    moveWallEnd(plan, 'end', 3000)

    await typeInto('Width', '1.2')

    expect(plan.stored().width).toBe(1200)
    expect(plan.stored().position).toBeCloseTo(3000 - 1200 / 2)
  })
})

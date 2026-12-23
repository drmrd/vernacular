import { act, cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import {
  OPENING_NODE_PREFIX,
  createEmptyProject,
  createFloor,
  createOpening,
  createWall,
  type Opening,
  type Project,
} from '../../core'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { GROUND_FLOOR_ID, mountRoofTool, planNotice } from '../elements/roof/roof-tool-test-support'
import { pressKey } from './selection-keyboard-test-support'

afterEach(cleanup)

const WALL_ID = 'south'
const WALL_LENGTH_MM = 8000
const DOOR_WIDTH_MM = 900
const OVERLAP = 'That would overlap an opening already in this wall'

const door = (id: string, position: number) =>
  createOpening({
    id,
    type: 'single-swing-door',
    hostWallId: WALL_ID,
    position,
    width: DOOR_WIDTH_MM,
  })

/** An invented plan: one wall from the origin eastward. */
function planWith(openings: Opening[] = [], wallLengthMm = WALL_LENGTH_MM): Project {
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

function mountOver(openings: Opening[] = [], wallLengthMm = WALL_LENGTH_MM) {
  const plan = mountRoofTool({ project: planWith(openings, wallLengthMm), withInspector: true })
  plan.turnSnappingOff()
  return { ...plan, openings: () => plan.session.getProject().floors[0]!.openings }
}

function mountOpeningTool(openings: Opening[] = [], wallLengthMm = WALL_LENGTH_MM) {
  const plan = mountOver(openings, wallLengthMm)
  plan.changeTool('place-opening')
  return plan
}

describe('a new opening near the end of a wall', () => {
  it('is placed with its jamb at the start when a press lands near the start', () => {
    const plan = mountOpeningTool()

    plan.pressAt({ x: 100, y: 0 })

    const [placed] = plan.openings()
    expect(placed!.position).toBe(placed!.width / 2)
    expect(planNotice()).toBeNull()
  })

  it('is placed with its jamb at the end when a press lands near the end', () => {
    const plan = mountOpeningTool()

    plan.pressAt({ x: WALL_LENGTH_MM - 100, y: 0 })

    const [placed] = plan.openings()
    expect(placed!.position).toBe(WALL_LENGTH_MM - placed!.width / 2)
    expect(planNotice()).toBeNull()
  })

  it('is placed with its jamb at the start when Enter places it at the start', () => {
    const plan = mountOpeningTool()

    act(() => void pressKey('Enter'))

    const [placed] = plan.openings()
    expect(placed!.position).toBe(placed!.width / 2)
  })

  it('is narrowed to the whole of a wall that is shorter than it', () => {
    const shortWallMm = 600
    const plan = mountOpeningTool([], shortWallMm)

    plan.pressAt({ x: shortWallMm / 2, y: 0 })

    const [placed] = plan.openings()
    expect([placed!.position, placed!.width]).toEqual([shortWallMm / 2, shortWallMm])
  })

  it('is refused when sliding it onto the wall puts it across another opening', () => {
    // The stored door starts at x = 550: clear of a span around the press, not of the slid one.
    const plan = mountOpeningTool([door('door-near-start', 1000)])

    plan.pressAt({ x: 50, y: 0 })

    expect(plan.openings()).toHaveLength(1)
    expect(planNotice()).toBe(OVERLAP)
  })
})

describe('a drag of an opening beyond the end of its wall', () => {
  it.each([
    ['past the end', WALL_LENGTH_MM + 1000, WALL_LENGTH_MM - DOOR_WIDTH_MM / 2],
    ['before the start', -1000, DOOR_WIDTH_MM / 2],
  ])('stops with its jamb at the wall end when the pointer goes %s', (_where, x, stopped) => {
    const plan = mountOver([door('door-1', 4000)])
    act(() => plan.selection.select(elementRefOf(`${OPENING_NODE_PREFIX}door-1`)))

    plan.pressDown({ x: 4000, y: 0 })
    plan.dragTo({ x, y: 0 })
    plan.release({ x, y: 0 })

    expect(plan.openings()[0]!.position).toBe(stopped)
    expect(planNotice()).toBeNull()
  })
})

describe('a width typed for an opening near the end of its wall', () => {
  it('stops at the widest span around the opening that stays on the wall', async () => {
    const user = userEvent.setup()
    // Centered 600 from the start, so it can be 1200 wide at most where it stands.
    const plan = mountOver([door('door-1', 600)])
    act(() => plan.selection.select(elementRefOf(`${OPENING_NODE_PREFIX}door-1`)))

    const widthField = screen.getByLabelText(/width/i)
    await user.clear(widthField)
    await user.type(widthField, '3{Enter}')

    const [opening] = plan.openings()
    expect([opening!.position, opening!.width]).toEqual([600, 1200])
  })
})

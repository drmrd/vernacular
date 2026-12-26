import { act, fireEvent, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Dimension, LibraryItem, Point, Wall } from '../../core'
import { liveRegionText } from '../elements/roof/roof-tool-plan-test-support'
import { planNotice } from '../elements/roof/roof-tool-test-support'
import { useFurniturePlacement, type FurniturePlacementValue } from './furniture-placement-context'
import { mountDragPlan } from './plan-drag-test-support'
import { press } from './plan-keyboard-test-support'

afterEach(() => vi.restoreAllMocks())

const REPEATS = 5
const HELD = { repeat: true }

// Points of the plan that the arrow keys reach from the origin, where the candidate starts.
const BELOW_THE_ORIGIN: Point = { x: 0, y: -1000 }
const BESIDE_IT: Point = { x: 1000, y: -1000 }
const STEPS_TO_A_BARE_STRETCH_OF_WALL = 45

const STOOL: LibraryItem = {
  reference: { scope: 'user', contentHash: 'hash-stool' },
  name: 'Stool',
  kind: 'furniture',
  categories: [],
  eras: [],
  footprint: { width: 400, depth: 400 },
  height: 450,
}

interface Shell {
  furniture?: FurniturePlacementValue
}

function ShellProbe({ shell }: { shell: Shell }) {
  shell.furniture = useFurniturePlacement()
  return <button type="button">Library</button>
}

function mountPlanWith(tool: string) {
  const shell: Shell = {}
  const plan = mountDragPlan('furniture', { beside: <ShellProbe shell={shell} /> })
  plan.changeTool(tool)
  // Only the Furniture tool keeps an armed item.
  act(() => shell.furniture!.armItem(STOOL))
  return plan
}

type Plan = ReturnType<typeof mountPlanWith>

/** One press of Enter that lasts long enough to repeat. */
async function holdEnter(): Promise<void> {
  await press('Enter')
  await press('Enter', REPEATS, HELD)
}

const whole = ({ x, y }: Point): Point => ({ x: Math.round(x), y: Math.round(y) })

function ends({ start, end }: Wall | Dimension) {
  return { start: whole(start), end: whole(end) }
}

/** The walls drawn since the mount, after the one wall that the plan starts with. */
function drawnWalls(plan: Plan) {
  return plan.project().floors[0]!.walls.slice(1).map(ends)
}

const PLACING_TOOLS = [
  {
    piece: 'piece of furniture',
    tool: 'place-furniture',
    stepsRight: 0,
    count: (plan: Plan) => plan.project().floors[0]!.furniture.length,
  },
  {
    piece: 'stair',
    tool: 'place-stair',
    stepsRight: 0,
    count: (plan: Plan) => plan.project().stairs.length,
  },
  {
    piece: 'opening',
    tool: 'place-opening',
    stepsRight: STEPS_TO_A_BARE_STRETCH_OF_WALL,
    count: (plan: Plan) => plan.project().floors[0]!.openings.length,
  },
]

describe('a held Enter key with a tool that places a piece', () => {
  it.each(PLACING_TOOLS)('places one $piece', async ({ tool, stepsRight, count }) => {
    const plan = mountPlanWith(tool)
    await press('ArrowRight', stepsRight)
    const before = count(plan)

    await holdEnter()

    expect(count(plan)).toBe(before + 1)
  })

  it('keeps saying that the opening was placed, and refuses nothing', async () => {
    mountPlanWith('place-opening')
    await press('ArrowRight', STEPS_TO_A_BARE_STRETCH_OF_WALL)
    await press('Enter')
    const spoken = liveRegionText()

    await press('Enter', REPEATS, HELD)

    expect(spoken).toMatch(/placed/i)
    expect(liveRegionText()).toBe(spoken)
    expect(planNotice()).toBeNull()
  })

  it('places a second piece for a second press', async () => {
    const plan = mountPlanWith('place-furniture')
    const before = plan.project().floors[0]!.furniture.length
    await holdEnter()

    await press('Enter')

    expect(plan.project().floors[0]!.furniture).toHaveLength(before + 2)
  })
})

describe('a held Enter key with a tool that takes points', () => {
  it('leaves a wall run open at its first corner', async () => {
    const plan = mountPlanWith('draw-wall')
    await press('ArrowDown', 10)

    await holdEnter()
    expect(drawnWalls(plan)).toEqual([])
    await press('ArrowRight', 10)
    await press('Enter')

    expect(drawnWalls(plan)).toEqual([{ start: BELOW_THE_ORIGIN, end: BESIDE_IT }])
  })

  it('leaves a measurement open at its first point', async () => {
    const plan = mountPlanWith('dimension')
    const dimensions = () => plan.project().floors[0]!.dimensions.map(ends)
    await press('ArrowDown', 10)

    await holdEnter()
    expect(dimensions()).toEqual([])
    await press('ArrowRight', 10)
    await press('Enter')

    expect(dimensions()).toEqual([{ start: BELOW_THE_ORIGIN, end: BESIDE_IT }])
  })
})

describe('the other keys that are held down with a tool', () => {
  it('moves the candidate at each repeat of an arrow key', async () => {
    const plan = mountPlanWith('draw-wall')

    await press('ArrowRight')
    await press('ArrowRight', REPEATS, HELD)

    expect(plan.candidate()).toEqual({ x: 600, y: 0 })
  })

  it('steps a wall run back at each repeat of Backspace', async () => {
    const plan = mountPlanWith('draw-wall')
    await press('ArrowDown', 10)
    await press('Enter')
    await press('ArrowRight', 10)
    await press('Enter')
    await press('ArrowDown', 10)
    await press('Enter')
    expect(drawnWalls(plan)).toHaveLength(2)

    await press('Backspace')
    await press('Backspace', 1, HELD)

    expect(drawnWalls(plan)).toEqual([])
  })
})

const ALL_TOOLS = ['draw-wall', 'dimension', 'place-opening', 'place-furniture', 'place-stair']

describe.each(ALL_TOOLS)('a repeat of Enter with the %s tool', (tool) => {
  it('is claimed', () => {
    mountPlanWith(tool)

    expect(fireEvent.keyDown(window, { key: 'Enter', ...HELD })).toBe(false)
  })

  it('is left to an ordinary button that has the focus', () => {
    mountPlanWith(tool)
    const button = screen.getByRole('button', { name: 'Library' })
    act(() => button.focus())

    expect(fireEvent.keyDown(button, { key: 'Enter', ...HELD })).toBe(true)
  })
})

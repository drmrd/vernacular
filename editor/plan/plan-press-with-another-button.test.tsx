import { act } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Dimension, LibraryItem, Point, Wall } from '../../core'
import { armCalibration, mountPlanWith, type CalibrationPlan } from './calibration-test-support'
import type { PressOptions } from './plan-pointer-test-support'

afterEach(() => vi.restoreAllMocks())

const OTHER_BUTTONS = [
  { name: 'the secondary button', button: 2 },
  { name: 'the back side button', button: 3 },
  { name: 'the forward side button', button: 4 },
]
const PRIMARY_BUTTON = 0
const MIDDLE_BUTTON = 1

// Three points away from everything on the plan that the shared support mounts.
const A: Point = { x: 1000, y: -2000 }
const B: Point = { x: 2500, y: -3000 }
const C: Point = { x: 4000, y: -2000 }
const ON_THE_BARE_WALL: Point = { x: 4500, y: 0 }

const STOOL: LibraryItem = {
  reference: { scope: 'user', contentHash: 'hash-stool' },
  name: 'Stool',
  kind: 'furniture',
  categories: [],
  eras: [],
  footprint: { width: 400, depth: 400 },
  height: 450,
}

const whole = ({ x, y }: Point): Point => ({ x: Math.round(x), y: Math.round(y) })

function ends({ start, end }: Wall | Dimension) {
  return { start: whole(start), end: whole(end) }
}

/** The walls drawn since the mount, after the one wall that the plan starts with. */
function drawnWalls(plan: CalibrationPlan) {
  return plan.project().floors[0]!.walls.slice(1).map(ends)
}

function clickAroundAnotherPress(plan: CalibrationPlan, other: PressOptions): void {
  plan.click(A)
  plan.click(B, other)
  plan.click(C)
}

const PLACING_TOOLS = [
  { placed: 'no opening', tool: 'place-opening', at: ON_THE_BARE_WALL },
  { placed: 'no stair', tool: 'place-stair', at: C },
  { placed: 'no furniture', tool: 'place-furniture', at: C },
]

describe.each(OTHER_BUTTONS)('a press on the plan with $name', ({ button }) => {
  it.each(PLACING_TOOLS)('places $placed', ({ tool, at }) => {
    const plan = mountPlanWith(tool)
    act(() => plan.shell.furniture!.armItem(STOOL))
    const before = plan.project()

    plan.click(at, { button })

    expect(plan.dispatchedTypes()).toEqual([])
    expect(plan.project()).toBe(before)
    plan.click(at)
    expect(plan.dispatchedTypes()).toHaveLength(1)
  })

  it('adds no corner to a wall run', () => {
    const plan = mountPlanWith('draw-wall')

    clickAroundAnotherPress(plan, { button })

    expect(drawnWalls(plan)).toEqual([{ start: A, end: C }])
  })

  it('takes no end of a dimension', () => {
    const plan = mountPlanWith('dimension')

    clickAroundAnotherPress(plan, { button })

    expect(plan.project().floors[0]!.dimensions.map(ends)).toEqual([{ start: A, end: C }])
  })

  it('takes no end of a calibration', () => {
    const plan = mountPlanWith('select')
    const scale = armCalibration(plan, '6 m')
    const scaleBefore = scale()

    plan.click(A)
    plan.click(B, { button })

    expect(scale()).toBe(scaleBefore)
    plan.click(C)
    // 6 m over the 3000 pixels of the image that lie between A and C.
    expect(scale()).toBeCloseTo(2)
  })

  it('keeps the selection under the Select tool', () => {
    const plan = mountPlanWith('select')
    const selected = [...plan.selection.getSelectedIds()]

    plan.click(C, { button })

    expect([...plan.selection.getSelectedIds()]).toEqual(selected)
    plan.click(C)
    expect([...plan.selection.getSelectedIds()]).toEqual([])
  })
})

describe('a press on the plan with the middle button under the Wall tool', () => {
  it('pans the plan and adds no wall', () => {
    const plan = mountPlanWith('draw-wall')
    const before = plan.clientOf(A)
    const onScreen = plan.clientOf(B)

    plan.pressDown(A, { button: MIDDLE_BUTTON })
    plan.dragTo(B, { button: MIDDLE_BUTTON })
    plan.release(B, { button: MIDDLE_BUTTON })

    expect(plan.clientOf(A).clientX).toBeCloseTo(onScreen.clientX)
    expect(plan.clientOf(A).clientY).toBeCloseTo(onScreen.clientY)
    expect(plan.clientOf(A)).not.toEqual(before)
    expect(drawnWalls(plan)).toEqual([])
  })
})

describe('a press with Control held and the primary button', () => {
  const PLATFORMS = [
    {
      platform: 'MacIntel',
      outcome: 'places no corner, as it opens the menu there',
      walls: [{ start: A, end: C }],
    },
    {
      platform: 'Win32',
      outcome: 'places a corner',
      walls: [
        { start: A, end: B },
        { start: B, end: C },
      ],
    },
  ]

  it.each(PLATFORMS)('on $platform $outcome', ({ platform, walls }) => {
    vi.spyOn(window.navigator, 'platform', 'get').mockReturnValue(platform)
    const plan = mountPlanWith('draw-wall')

    clickAroundAnotherPress(plan, { button: PRIMARY_BUTTON, ctrlKey: true })

    expect(drawnWalls(plan)).toEqual(walls)
  })
})

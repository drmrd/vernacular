import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { calibrateUnderlay, moveUnderlay, type Point } from '../../core'
import {
  armImage,
  mountPlanWith,
  placeSketch,
  sketchOf,
  type CalibrationPlan,
} from './calibration-test-support'
import { CHAIR_CENTER, GROUND } from './plan-drag-test-support'
import { UnderlayMenuPanel } from './underlay-menu-panel'

afterEach(() => vi.restoreAllMocks())

const KNOWN_DISTANCE = '3 m'
// Far enough that a point kept in plan millimeters would miss the image by several widths.
const MOVE_DELTA: Point = { x: 2000, y: -3000 }

/** The plan point where a pixel of the image is now. */
function placeOf(plan: CalibrationPlan, pixel: Point): Point {
  const { offset, millimetersPerPixel } = sketchOf(plan).placement
  return {
    x: offset.x + pixel.x * millimetersPerPixel,
    y: offset.y + pixel.y * millimetersPerPixel,
  }
}

function clickPixel(plan: CalibrationPlan, pixel: Point): void {
  plan.click(placeOf(plan, pixel))
}

const scaleOf = (plan: CalibrationPlan): number => sketchOf(plan).placement.millimetersPerPixel

function storeScale(plan: CalibrationPlan, millimetersPerPixel: number): void {
  const { id, placement } = sketchOf(plan)
  act(() => {
    plan.session.dispatch(calibrateUnderlay(GROUND, id, { ...placement, millimetersPerPixel }))
  })
}

function moveImage(plan: CalibrationPlan): void {
  act(() => {
    plan.session.dispatch(moveUnderlay(GROUND, sketchOf(plan).id, MOVE_DELTA))
  })
}

const undo = (plan: CalibrationPlan): void => act(() => void plan.session.undo())
const redo = (plan: CalibrationPlan): void => act(() => void plan.session.redo())

/** The plan with an image on its ground floor, under the Select tool. */
function mountSketch(beside?: ReactNode) {
  const plan = mountPlanWith('select', beside)
  const underlayId = placeSketch(plan)
  const arm = (knownDistance = KNOWN_DISTANCE): void => armImage(plan, underlayId, knownDistance)
  return { plan, arm }
}

describe('a calibration whose image changes between its two clicks', () => {
  it('measures on the image when an undo changes the scale', () => {
    const { plan, arm } = mountSketch()
    storeScale(plan, 10)
    storeScale(plan, 5)
    arm()

    clickPixel(plan, { x: 100, y: 100 })
    undo(plan)
    clickPixel(plan, { x: 400, y: 100 })

    // 3 m over the 300 pixels between the two clicks.
    expect(scaleOf(plan)).toBeCloseTo(10)
  })

  it.each([
    { change: 'an undo moves the image back', before: moveImage, between: undo },
    {
      change: 'a redo moves the image again',
      before: (plan: CalibrationPlan) => {
        moveImage(plan)
        undo(plan)
      },
      between: redo,
    },
  ])('measures on the image when $change', ({ before, between }) => {
    const { plan, arm } = mountSketch()
    before(plan)
    arm()

    clickPixel(plan, { x: 100, y: 100 })
    between(plan)
    clickPixel(plan, { x: 400, y: 100 })

    expect(scaleOf(plan)).toBeCloseTo(10)
  })
})

describe('the measuring line of a calibration', () => {
  it('follows its first pixel through an undo, and goes with the second click', () => {
    const { plan, arm } = mountSketch()
    storeScale(plan, 10)
    storeScale(plan, 5)
    arm()
    const pointer: Point = { x: 3000, y: 2500 }
    const endsAt = (at: Point): [number, number] => {
      const { clientX, clientY } = plan.clientOf(at)
      return [clientX, clientY]
    }

    clickPixel(plan, { x: 100, y: 100 })
    plan.moveTo(pointer)
    undo(plan)

    expect(plan.calibrationLine()).toEqual([
      expect.objectContaining({
        from: endsAt(placeOf(plan, { x: 100, y: 100 })),
        to: endsAt(pointer),
      }),
    ])

    clickPixel(plan, { x: 400, y: 100 })
    expect(plan.calibrationLine()).toEqual([])
  })
})

describe('a calibration whose image an undo takes away', () => {
  it.each([
    { when: 'between the two clicks', clicksBefore: [{ x: 1000, y: -2000 }] },
    { when: 'before the first click', clicksBefore: [] },
  ])('says so and returns to Select at the next click, $when', ({ clicksBefore }) => {
    const { plan, arm } = mountSketch()
    arm()
    clicksBefore.forEach((at) => plan.click(at))
    undo(plan)
    const withoutImage = plan.project()

    plan.click({ x: 2500, y: -3000 })

    expect(
      screen.getByText(/^The underlay being calibrated is no longer on this floor/),
    ).toBeInTheDocument()
    expect(plan.project()).toBe(withoutImage)
    expect(plan.shell.tools!.tool).toBe('select')
  })
})

describe('a finished calibration', () => {
  it('returns to Select, and its second click selects nothing', () => {
    const { plan, arm } = mountSketch()
    storeScale(plan, 10)
    arm()
    act(() => plan.selection.clear())

    clickPixel(plan, { x: 200, y: 200 })
    // The second click lands on the chair of the invented plan.
    plan.click(CHAIR_CENTER)

    expect(scaleOf(plan)).toBeCloseTo(15)
    expect(plan.shell.tools!.tool).toBe('select')
    expect([...plan.selection.getSelectedIds()]).toEqual([])
    plan.click(CHAIR_CENTER)
    expect([...plan.selection.getSelectedIds()]).toEqual(['furniture:chair-a'])
  })
})

/** Presses Calibrate in the underlay menu, and opens the menu first when it is closed. */
async function calibrateFromThePanel(user: ReturnType<typeof userEvent.setup>): Promise<void> {
  if (screen.queryByRole('button', { name: /calibrate/i }) === null) {
    await user.click(screen.getByRole('button', { name: /underlay/i }))
  }
  await user.click(screen.getByRole('button', { name: /calibrate/i }))
}

describe('one calibration after another', () => {
  it('gives each its scale from the panel, and keeps the entered distance', async () => {
    const user = userEvent.setup()
    const { plan } = mountSketch(<UnderlayMenuPanel />)
    await calibrateFromThePanel(user)
    await user.type(screen.getByRole('textbox', { name: 'Known distance' }), KNOWN_DISTANCE)

    clickPixel(plan, { x: 100, y: 100 })
    clickPixel(plan, { x: 400, y: 100 })
    expect(scaleOf(plan)).toBeCloseTo(10)

    await calibrateFromThePanel(user)
    expect(screen.getByRole('textbox', { name: 'Known distance' })).toHaveValue(KNOWN_DISTANCE)
    clickPixel(plan, { x: 100, y: 100 })
    clickPixel(plan, { x: 250, y: 100 })
    expect(scaleOf(plan)).toBeCloseTo(20)
  })

  it('gives the scale of the last one after an undo between them', () => {
    const { plan, arm } = mountSketch()
    arm()
    clickPixel(plan, { x: 100, y: 100 })
    clickPixel(plan, { x: 400, y: 100 })
    undo(plan)

    arm()
    clickPixel(plan, { x: 100, y: 100 })
    clickPixel(plan, { x: 250, y: 100 })

    expect(scaleOf(plan)).toBeCloseTo(20)
  })
})

describe('a calibration with a blank distance', () => {
  it('keeps its tool, and takes two new clicks once a distance is entered', () => {
    const { plan, arm } = mountSketch()
    arm('')

    clickPixel(plan, { x: 100, y: 100 })
    clickPixel(plan, { x: 400, y: 100 })

    expect(screen.getByText(/^Enter the known distance/)).toBeInTheDocument()
    expect(plan.shell.tools!.tool).toBe('calibrate')
    expect(scaleOf(plan)).toBe(1)

    act(() => plan.shell.underlay!.setKnownDistance({ text: KNOWN_DISTANCE }))
    clickPixel(plan, { x: 100, y: 100 })
    clickPixel(plan, { x: 250, y: 100 })

    expect(scaleOf(plan)).toBeCloseTo(20)
  })
})

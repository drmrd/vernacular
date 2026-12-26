import { fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Point } from '../../core'
import { ToolsPanel } from '../tools/tools-panel'
import { CHAIR_CENTER, mountDragPlan } from './plan-drag-test-support'
import type { PressOptions } from './plan-pointer-test-support'

afterEach(() => vi.restoreAllMocks())

const ORIGIN: Point = { x: 0, y: 0 }
// Open floor, clear of the wall, the chair, and the stair.
const OPEN_FLOOR: Point = { x: 3000, y: -2000 }
const ELSEWHERE: Point = { x: 5000, y: -1000 }
// A stretch of the wall with no door in it, where the Door tool would place one.
const BARE_WALL: Point = { x: 4500, y: 0 }
const DRAG_BY: Point = { x: 1000, y: -1000 }

/** The whole plan with the real tool chips, an ordinary button, and a text field beside it. */
function mountPlanWithTools() {
  return mountDragPlan('furniture', {
    beside: (
      <>
        <ToolsPanel />
        <button type="button">Undo</button>
        <input aria-label="Name" />
      </>
    ),
  })
}

type Plan = ReturnType<typeof mountPlanWithTools>

const toolChip = (name: string) => screen.getByRole('radio', { name })

/** Arms a tool by a click on its chip, which keeps the focus. */
async function chooseTool(name: string): Promise<HTMLElement> {
  const chip = toolChip(name)
  await userEvent.click(chip)
  expect(chip).toHaveFocus()
  expect(chip).toBeChecked()
  return chip
}

/** A primary-button drag on the plan, with how far it went and how far the view moved with it. */
function dragOnPlan(plan: Plan, from: Point, options: PressOptions = {}) {
  const to: Point = { x: from.x + DRAG_BY.x, y: from.y + DRAG_BY.y }
  const start = plan.clientOf(from)
  const end = plan.clientOf(to)
  const before = plan.clientOf(ORIGIN)
  plan.pressDown(from, options)
  plan.dragTo(to, options)
  const after = plan.clientOf(ORIGIN)
  plan.release(to, options)
  return {
    pointer: { x: end.clientX - start.clientX, y: end.clientY - start.clientY },
    view: { x: after.clientX - before.clientX, y: after.clientY - before.clientY },
  }
}

function expectPanned({ pointer, view }: ReturnType<typeof dragOnPlan>): void {
  expect(view.x).toBeCloseTo(pointer.x)
  expect(view.y).toBeCloseTo(pointer.y)
}

const STILL = { x: 0, y: 0 }

const DRAWING_TOOLS = [
  { tool: 'Wall', from: OPEN_FLOOR },
  { tool: 'Dimension', from: OPEN_FLOOR },
  { tool: 'Door', from: BARE_WALL },
]

describe('Space held right after a tool is chosen from its chip', () => {
  it.each(DRAWING_TOOLS)(
    'pans the plan and leaves the $tool tool with nothing drawn',
    async ({ tool, from }) => {
      const plan = mountPlanWithTools()
      const chip = await chooseTool(tool)

      plan.holdSpace(chip)
      const drag = dragOnPlan(plan, from)
      plan.releaseSpace(chip)
      // A first point left by the drag would be completed by this press.
      plan.pressAt(ELSEWHERE)

      expectPanned(drag)
      expect(plan.dispatchedTypes()).toEqual([])
    },
  )

  it('pans a drag that starts on the selected chair under Select and moves nothing', async () => {
    const plan = mountPlanWithTools()
    const chip = await chooseTool('Select')

    plan.holdSpace(chip)
    const drag = dragOnPlan(plan, CHAIR_CENTER)
    plan.releaseSpace(chip)

    expectPanned(drag)
    expect(plan.chairPosition()).toEqual(CHAIR_CENTER)
    expect(plan.dispatchedTypes()).toEqual([])
  })

  it('claims the release, so that the chip is not pressed, and keeps the tool armed', async () => {
    const plan = mountPlanWithTools()
    const chip = await chooseTool('Wall')
    plan.holdSpace(chip)

    const releaseLeftToTheChip = plan.releaseSpace(chip)

    expect(releaseLeftToTheChip).toBe(false)
    expect(chip).toBeChecked()
  })
})

const OTHER_CONTROLS = [
  { control: 'an ordinary button', find: () => screen.getByRole('button', { name: 'Undo' }) },
  { control: 'the chip of a tool that is not armed', find: () => toolChip('Dimension') },
]

// The Wall tool, unlike Select, never pans on a plain drag, so only Space can move the view below.
describe('Space on a control that answers it itself', () => {
  it.each(OTHER_CONTROLS)('leaves the key to $control and starts no pan', async ({ find }) => {
    const plan = mountPlanWithTools()
    await chooseTool('Wall')
    const control = find()
    control.focus()

    const pressLeftToIt = plan.holdSpace(control)
    const drag = dragOnPlan(plan, OPEN_FLOOR)
    const releaseLeftToIt = plan.releaseSpace(control)

    expect(pressLeftToIt).toBe(true)
    expect(releaseLeftToIt).toBe(true)
    expect(drag.view).toEqual(STILL)
  })

  it('starts no pan from a text field', async () => {
    const plan = mountPlanWithTools()
    await chooseTool('Wall')
    const field = screen.getByRole('textbox', { name: 'Name' })
    field.focus()

    plan.holdSpace(field)
    const drag = dragOnPlan(plan, OPEN_FLOOR)

    expect(drag.view).toEqual(STILL)
  })
})

/** Holds Space under the Wall tool and drags with Control held, on the given platform. */
async function controlDragWithSpace(platform: string) {
  vi.spyOn(window.navigator, 'platform', 'get').mockReturnValue(platform)
  const plan = mountPlanWithTools()
  const chip = await chooseTool('Wall')
  plan.holdSpace(chip)
  return { plan, drag: dragOnPlan(plan, OPEN_FLOOR, { ctrlKey: true }) }
}

describe('Space held on a press with Control', () => {
  it('neither pans nor draws on a Mac, where that press opens the menu', async () => {
    const { plan, drag } = await controlDragWithSpace('MacIntel')

    expect(drag.view).toEqual(STILL)
    expect(plan.dispatchedTypes()).toEqual([])
  })

  it('pans on a platform where Control leaves the press a primary one', async () => {
    const { drag } = await controlDragWithSpace('Win32')

    expectPanned(drag)
  })
})

describe('Space released', () => {
  it('lets go, so that the next drag draws a wall and leaves the view', async () => {
    const plan = mountPlanWithTools()
    const chip = await chooseTool('Wall')
    plan.holdSpace(chip)
    dragOnPlan(plan, OPEN_FLOOR)

    plan.releaseSpace(chip)
    const drag = dragOnPlan(plan, OPEN_FLOOR)

    expect(drag.view).toEqual(STILL)
    // The wall of the plan, and the one that the drag after the release draws.
    expect(plan.project().floors[0]!.walls).toHaveLength(2)
  })
})

describe('Space still held when the window loses the focus', () => {
  it('lets go, so that the next drag draws a wall and the view stays', async () => {
    const plan = mountPlanWithTools()
    await chooseTool('Wall')
    plan.holdSpace()

    fireEvent.blur(window)
    const drag = dragOnPlan(plan, OPEN_FLOOR)

    expect(drag.view).toEqual(STILL)
    // The wall of the plan, and the one that the drag draws from its press to its release.
    expect(plan.project().floors[0]!.walls).toHaveLength(2)
  })

  it('pans again when Space is held after that', async () => {
    const plan = mountPlanWithTools()
    await chooseTool('Wall')
    plan.holdSpace()
    fireEvent.blur(window)

    plan.holdSpace()

    expectPanned(dragOnPlan(plan, OPEN_FLOOR))
  })
})

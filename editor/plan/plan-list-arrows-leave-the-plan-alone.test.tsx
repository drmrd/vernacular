import { act, fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { removeStair } from '../../core'
import { addArmButton } from '../elements/porch/porch-arm-tool-test-support'
import { mountSelectedPorch } from '../elements/porch/porch-steps-test-support'
import { EditLayerPanel } from '../tools/edit-layer-panel'
import { mountDragPlan, WALL_END } from './plan-drag-test-support'

afterEach(() => vi.restoreAllMocks())

const ARROWS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']
const WITH_AND_WITHOUT_SHIFT = [
  { held: 'without Shift', shiftKey: false },
  { held: 'with Shift', shiftKey: true },
]

function planEntries(): HTMLElement[] {
  return within(screen.getByRole('listbox', { name: 'Plan entities' })).getAllByRole('option')
}

/** The keys among `keys` whose default the focused entry and the plan both left standing. */
function unclaimedOn(entry: HTMLElement, keys: string[], shiftKey = false): string[] {
  return keys.filter((key) => fireEvent.keyDown(entry, { key, shiftKey }))
}

/** The whole plan with the chair selected, and then the wall chosen in the list with Enter. */
async function mountWithWallChosenInTheList() {
  const plan = mountDragPlan('furniture')
  const wall = screen.getByRole('option', { name: /^Wall 1/ })
  act(() => wall.focus())
  await userEvent.keyboard('{Enter}')
  expect([...plan.selection.getSelectedIds()]).toEqual(['wall:wall-a'])
  return { ...plan, wall }
}

describe('an arrow key in the list of plan entities', () => {
  it.each(WITH_AND_WITHOUT_SHIFT)(
    'moves the focus and leaves the selected wall where it is, $held',
    async ({ shiftKey }) => {
      const plan = await mountWithWallChosenInTheList()
      const [first, second] = planEntries()
      const steps = [
        { key: 'ArrowDown', landsOn: second },
        { key: 'ArrowUp', landsOn: first },
        { key: 'ArrowRight', landsOn: second },
        { key: 'ArrowLeft', landsOn: first },
      ]

      for (const { key, landsOn } of steps) {
        fireEvent.keyDown(document.activeElement!, { key, shiftKey })
        expect(landsOn).toHaveFocus()
      }

      expect(plan.dispatchedTypes()).toEqual([])
      expect(plan.wallEnd()).toEqual(WALL_END)
    },
  )

  it.each([
    { entry: 'first', jump: 'Home', at: 0, outward: ['ArrowUp', 'ArrowLeft'] },
    { entry: 'last', jump: 'End', at: -1, outward: ['ArrowDown', 'ArrowRight'] },
  ])(
    'is claimed at the $entry entry, where the focus has nowhere to go',
    async ({ jump, at, outward }) => {
      const plan = await mountWithWallChosenInTheList()
      fireEvent.keyDown(plan.wall, { key: jump })
      const entry = planEntries().at(at)!
      expect(entry).toHaveFocus()

      expect(unclaimedOn(entry, outward)).toEqual([])

      expect(entry).toHaveFocus()
      expect(plan.dispatchedTypes()).toEqual([])
    },
  )

  it.each(WITH_AND_WITHOUT_SHIFT)('is claimed in a list with one entry, $held', ({ shiftKey }) => {
    const plan = mountDragPlan('wall', { beside: <EditLayerPanel /> })
    // The Walls layer lists no door and no chair, but it does list a stair.
    act(() => void plan.session.dispatch(removeStair('stair-a')))
    fireEvent.click(screen.getByRole('radio', { name: 'Walls' }))
    const entries = planEntries()
    expect(entries).toHaveLength(1)
    act(() => entries[0]!.focus())
    const sentBefore = plan.dispatchedTypes().length

    expect(unclaimedOn(entries[0]!, ARROWS, shiftKey)).toEqual([])

    expect(plan.dispatchedTypes().slice(sentBefore)).toEqual([])
    expect(plan.wallEnd()).toEqual(WALL_END)
  })
})

describe('an arrow key that no control has used', () => {
  it.each([
    { held: 'without Shift', shiftKey: false, distance: 100 },
    { held: 'with Shift', shiftKey: true, distance: 1000 },
  ])(
    'moves the selected wall by $distance mm while the focus is on the page, $held',
    ({ shiftKey, distance }) => {
      const plan = mountDragPlan('wall')
      expect(document.body).toHaveFocus()

      fireEvent.keyDown(document.body, { key: 'ArrowRight', shiftKey })

      expect(plan.wallEnd()).toEqual({ x: WALL_END.x + distance, y: WALL_END.y })
    },
  )

  it('passes through the list to a tool that takes the keys of the plan', async () => {
    const { candidate, dispatched } = mountSelectedPorch()
    act(() => addArmButton().focus())
    await userEvent.keyboard('{Enter}')
    const porchEntry = screen.getByRole('option', { name: /^Porch 1/ })
    expect(porchEntry).toHaveFocus()
    const start = candidate()!

    fireEvent.keyDown(porchEntry, { key: 'ArrowRight' })

    expect(candidate()).toEqual({ x: start.x + 100, y: start.y })
    expect(porchEntry).toHaveFocus()
    expect(dispatched()).toEqual([])
  })
})

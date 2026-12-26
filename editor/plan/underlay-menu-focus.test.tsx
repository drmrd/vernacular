import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { ActiveFloorProvider, EditorSessionProvider, createActiveFloorStore } from '../../bridge'
import { createUnderlay, placeUnderlay, type Point, type Underlay } from '../../core'
import { pressesAtTheWindow } from '../design-system/window-keys-test-support'
import { GROUND, mountDragPlan } from './plan-drag-test-support'
import { UnderlayMenu } from './underlay-menu'
import { UnderlayMenuPanel } from './underlay-menu-panel'
import { renderWithSession, sessionWithUnderlays } from './underlay-test-support'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

// Three points away from everything on the plan that the shared support mounts.
const A: Point = { x: 1000, y: -2000 }
const B: Point = { x: 2500, y: -3000 }
const C: Point = { x: 4000, y: -2000 }

const launcher = () => screen.getByRole('button', { name: 'Underlay' })
const loadImage = () => screen.getByRole('menuitem', { name: 'Load image' })

const newUnderlay = () =>
  createUnderlay({
    image: { scope: 'project', contentHash: 'sha256-sketch' },
    width: 400,
    height: 400,
  })

function renderLauncher(onLoadImage: () => void = vi.fn()): UserEvent {
  renderWithSession(
    <UnderlayMenu
      floorId={GROUND}
      underlays={[]}
      dispatch={vi.fn()}
      onLoadImage={onLoadImage}
      onCalibrate={vi.fn()}
    />,
  )
  return userEvent.setup()
}

describe('opening the Underlay flyout', () => {
  it('puts the focus on Load image', async () => {
    const user = renderLauncher()

    await user.click(launcher())

    expect(loadImage()).toHaveFocus()
  })
})

describe('a press on the list of the Underlay flyout, beside its rows', () => {
  it('leaves the focus inside, so that Escape closes the flyout', async () => {
    const user = renderLauncher()
    await user.click(launcher())

    await user.click(screen.getByRole('menu'))
    await user.keyboard('{Escape}')

    expect(screen.queryByRole('menu')).toBeNull()
    expect(launcher()).toHaveFocus()
  })
})

// user-event never marks a keydown as a repeat, so the repeats are fired by hand.
const ENTER_PLACES: [string, boolean, () => HTMLElement][] = [
  ['the Underlay button of a closed flyout', false, launcher],
  ['the Underlay button of the open flyout', true, launcher],
  ['Load image', true, loadImage],
]

describe.each(ENTER_PLACES)('Enter on %s', (_place, isOpen, target) => {
  async function showTheFlyout() {
    const user = renderLauncher()
    if (isOpen) await user.click(launcher())
  }

  it('presses nothing while it is held', async () => {
    await showTheFlyout()

    const isDefaultAllowed = fireEvent.keyDown(target(), { key: 'Enter', repeat: true })

    expect(isDefaultAllowed).toBe(false)
  })

  it('keeps its default for a fresh press', async () => {
    await showTheFlyout()

    const isDefaultAllowed = fireEvent.keyDown(target(), { key: 'Enter' })

    expect(isDefaultAllowed).toBe(true)
  })
})

describe('Escape on the Underlay button of a closed flyout', () => {
  async function closeTheFlyoutWithEscape() {
    const heard = pressesAtTheWindow('Escape')
    const user = renderLauncher()
    await user.click(launcher())
    await user.keyboard('{Escape}')
    expect(launcher()).toHaveFocus()
    return { user, heard }
  }

  it('goes no further while it is the held press that closed it', async () => {
    const { heard } = await closeTheFlyoutWithEscape()

    fireEvent.keyDown(launcher(), { key: 'Escape', repeat: true })

    expect(heard).not.toHaveBeenCalled()
  })

  it('goes on to the window for a fresh press', async () => {
    const { user, heard } = await closeTheFlyoutWithEscape()

    await user.keyboard('{Escape}')

    expect(heard).toHaveBeenCalledTimes(1)
  })
})

const WAYS: [string, (user: UserEvent) => Promise<void>][] = [
  ['a click', (user) => user.click(loadImage())],
  [
    'Enter',
    async (user) => {
      act(() => loadImage().focus())
      await user.keyboard('{Enter}')
    },
  ],
]

describe('choosing Load image', () => {
  it.each(WAYS)(
    'with %s runs it once, with the flyout closed and the focus on Underlay',
    async (_way, choose) => {
      const focusedAtChoice: (Element | null)[] = []
      const onLoadImage = vi.fn(() => void focusedAtChoice.push(document.activeElement))
      const user = renderLauncher(onLoadImage)
      await user.click(launcher())

      await choose(user)

      expect(onLoadImage).toHaveBeenCalledTimes(1)
      expect(focusedAtChoice).toEqual([launcher()])
      expect(screen.queryByRole('menu')).toBeNull()
      expect(launcher()).toHaveFocus()
    },
  )
})

describe('removing an underlay from the flyout', () => {
  it('puts the focus on Load image and keeps the flyout open', async () => {
    const user = userEvent.setup()
    const session = sessionWithUnderlays(GROUND, [{ ...newUnderlay(), id: 'u1' } as Underlay])
    render(
      <EditorSessionProvider session={session}>
        <ActiveFloorProvider store={createActiveFloorStore(GROUND)}>
          <UnderlayMenuPanel />
        </ActiveFloorProvider>
      </EditorSessionProvider>,
    )
    await user.click(launcher())

    await user.click(screen.getByRole('button', { name: 'Remove' }))

    expect(screen.queryByRole('button', { name: 'Remove' })).toBeNull()
    expect(launcher()).toHaveAttribute('aria-expanded', 'true')
    expect(loadImage()).toHaveFocus()
  })
})

/** The whole plan with the flyout beside it, and a calibration armed against 6 m. */
async function armCalibrationFromTheFlyout() {
  const plan = mountDragPlan('wall', { beside: <UnderlayMenuPanel /> })
  act(() => void plan.session.dispatch(placeUnderlay(GROUND, newUnderlay())))
  const user = userEvent.setup()
  await user.click(launcher())
  await user.click(screen.getByRole('button', { name: 'Calibrate' }))
  await user.type(screen.getByLabelText('Known distance'), '6 m')
  const click = (at: Point): void => {
    plan.pressDown(at)
    plan.release(at)
  }
  const scale = () => plan.project().floors[0]!.underlays[0]!.placement.millimetersPerPixel
  return { user, click, scale }
}

describe('the Underlay flyout while a calibration is armed', () => {
  it('stays open through a press on the plan', async () => {
    const { click } = await armCalibrationFromTheFlyout()

    click(B)

    expect(screen.getByLabelText('Known distance')).toBeInTheDocument()
  })

  it('stays open through an Escape on the plan, which cancels the first click', async () => {
    const { user, click, scale } = await armCalibrationFromTheFlyout()
    const scaleBefore = scale()
    click(B)
    act(() => (document.activeElement as HTMLElement).blur())
    expect(document.body).toHaveFocus()

    await user.keyboard('{Escape}')

    expect(screen.getByLabelText('Known distance')).toBeInTheDocument()
    click(A)
    expect(scale()).toBe(scaleBefore)
    click(C)
    // 6 m over the 3000 pixels of the image that lie between A and C.
    expect(scale()).toBeCloseTo(2)
  })

  it('stays open on an Escape of a text composition in Known distance', async () => {
    await armCalibrationFromTheFlyout()

    fireEvent.keyDown(screen.getByLabelText('Known distance'), { key: 'Escape', isComposing: true })

    expect(launcher()).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByLabelText('Known distance')).toBeInTheDocument()
  })
})

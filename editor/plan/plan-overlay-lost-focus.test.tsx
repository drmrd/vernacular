import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { setRoofOutline, type Roof } from '../../core'
import { mountSelectedPorch } from '../elements/porch/porch-steps-test-support'
import { GROUND_FLOOR_ID } from '../elements/roof/roof-tool-test-support'
import { FIRST_ROOF_ID, mountRoofsWithTestHandles } from './element-handles-test-support'
import { entry, expectTheOnlyTabStop, planOf } from './plan-list-test-support'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

function planElements(): HTMLElement {
  return screen.getByRole('group', { name: 'Plan elements' })
}

/** Tabs into the list of the plan and goes to the wall of this length with the arrows. */
async function focusWall(length: number, lengths: readonly number[] = [1000, 2000, 3000]) {
  const user = userEvent.setup()
  const view = render(planOf(lengths))
  await user.tab()
  for (let step = 0; step < lengths.indexOf(length); step += 1) {
    await user.keyboard('{ArrowRight}')
  }
  expect(entry(length)).toHaveFocus()
  const show = (next: readonly number[]) => view.rerender(planOf(next))
  return { user, show }
}

describe('the plan list when the wall with the focus goes', () => {
  it.each([
    ['the next wall', { lost: 2000, after: [1000, 3000], next: 3000 }],
    ['the wall before, when it was the last', { lost: 3000, after: [1000, 2000], next: 2000 }],
  ])('puts the focus on %s', async (_, { lost, after, next }) => {
    const { show } = await focusWall(lost)

    show(after)

    expect(entry(next)).toHaveFocus()
    expectTheOnlyTabStop(next)
  })

  it('puts the focus on the plan when no wall is left', async () => {
    const { show } = await focusWall(1000, [1000])

    show([])

    expect(planElements()).toHaveFocus()
  })

  it('puts the focus on the plan, and the tab stop on the first entry, when other walls take their place', async () => {
    const { show } = await focusWall(2000)

    show([4000, 5000])

    expect(planElements()).toHaveFocus()
    expectTheOnlyTabStop(4000)
    expect(screen.queryByText(entry(4000).getAttribute('aria-label')!)).toBeNull()
  })

  it('leaves the focus on the neighbor when the lost wall comes back', async () => {
    const { show } = await focusWall(2000)

    show([1000, 3000])
    show([1000, 2000, 3000])

    expect(entry(3000)).toHaveFocus()
  })

  it('takes no focus that the user has moved off the plan list', async () => {
    const { user, show } = await focusWall(2000)
    await user.tab()
    expect(document.body).toHaveFocus()

    show([1000, 3000])

    expect(document.body).toHaveFocus()
  })
})

/** The outline with one more corner, south of the roof, and so with one more handle. */
function withAnotherCorner(outline: Roof['outline']): Roof['outline'] {
  const [south, ...others] = outline
  return [south!, { ...south!, id: 'bump', start: { x: 5000, y: -1000 } }, ...others]
}

describe('the plan when a handle with the focus goes', () => {
  it('puts the focus on the neighbor of the element in the list when the element is deleted', async () => {
    const user = userEvent.setup()
    mountSelectedPorch()
    act(() => screen.getAllByRole('button', { name: /(corner|edge) of Porch 1$/ })[0]!.focus())

    await user.keyboard('{Delete}')

    expect(screen.queryByRole('option', { name: 'Porch 1' })).toBeNull()
    expect(screen.getByRole('option', { name: /^Room 1,/ })).toHaveFocus()
  })

  it('puts the focus on the entry of its element when the element stays', () => {
    const { session } = mountRoofsWithTestHandles()
    const outline = session.getProject().floors[0]!.roofs![0]!.outline
    const bumped = setRoofOutline(GROUND_FLOOR_ID, FIRST_ROOF_ID, withAnotherCorner(outline))
    act(() => void session.dispatch(bumped))
    act(() => screen.getByRole('button', { name: 'bump corner of Roof 1' }).focus())

    act(() => void session.undo())

    expect(screen.queryByRole('button', { name: 'bump corner of Roof 1' })).toBeNull()
    expect(screen.getByRole('option', { name: 'Roof 1' })).toHaveFocus()
  })
})

import { act, cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { pressOnHandle } from './porch-handle-keys-test-support'
import {
  pressedRoofForms,
  roofFormButton,
  roofSideButton,
} from './porch-roof-controls-test-support'
import { mountSelectedPorch } from './porch-steps-test-support'

afterEach(cleanup)

const ONLY_EAVE_REASON = 'A roof needs at least one eave edge'

/**
 * The front porch after "Shed" is pressed, then the press of "Gable" on its south row, which the
 * rules refuse because the porch would have no eave edge left.
 */
async function refusedGableOnTheShedPorch() {
  const mounted = mountSelectedPorch()
  await userEvent.click(roofFormButton('Shed'))
  await userEvent.click(roofSideButton('South edge', 'Gable'))
  expect(screen.getByRole('alert')).toHaveTextContent(ONLY_EAVE_REASON)
  return mounted
}

describe('the notice of a refused press in the porch inspector', () => {
  it('stays while nothing about the porch changes', async () => {
    await refusedGableOnTheShedPorch()

    await userEvent.tab()

    expect(screen.getByRole('alert')).toHaveTextContent(ONLY_EAVE_REASON)
  })

  it('goes away when undo takes back the last change of the porch', async () => {
    const { session } = await refusedGableOnTheShedPorch()

    act(() => session.undo())

    expect(pressedRoofForms()).toStrictEqual(['Hip'])
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('goes away when redo brings back a change of the porch', async () => {
    const mounted = mountSelectedPorch()
    await userEvent.click(roofFormButton('Shed'))
    await userEvent.click(roofSideButton('East edge', 'Eave'))
    act(() => mounted.session.undo())
    await userEvent.click(roofSideButton('South edge', 'Gable'))
    expect(screen.getByRole('alert')).toHaveTextContent(ONLY_EAVE_REASON)

    act(() => mounted.session.redo())

    expect(roofSideButton('East edge', 'Eave')).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('goes away when a handle of the plan changes the porch', async () => {
    const { storedPorch } = await refusedGableOnTheShedPorch()
    const before = storedPorch()

    await pressOnHandle('South edge', 'ArrowDown')

    expect(storedPorch()).not.toStrictEqual(before)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})

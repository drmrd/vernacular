import { describe, it, expect, afterEach, vi } from 'vitest'
import { screen, cleanup, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SET_FURNITURE_FIT, type SetFurnitureFitParams } from '../../core'
import {
  FLOOR_ID,
  FURNITURE_ID,
  commandOfType,
  renderInspector,
} from './furniture-inspector-test-support'

afterEach(cleanup)

const MAX_TABS = 50

function fitButton(name: string) {
  return within(screen.getByRole('group', { name: 'Fit' })).getByRole('button', { name })
}

describe('FurnitureInspector fit', () => {
  it('shows Keep proportions pressed for a piece with no stored fit', () => {
    renderInspector(vi.fn())

    expect(fitButton('Keep proportions')).toHaveAttribute('aria-pressed', 'true')
    expect(fitButton('Stretch')).toHaveAttribute('aria-pressed', 'false')
  })

  it('shows Stretch pressed for a piece stored with the stretch fit', () => {
    renderInspector(vi.fn(), { fit: 'stretch' })

    expect(fitButton('Stretch')).toHaveAttribute('aria-pressed', 'true')
    expect(fitButton('Keep proportions')).toHaveAttribute('aria-pressed', 'false')
  })

  it('dispatches setFurnitureFit with stretch when Stretch is chosen', async () => {
    const dispatch = vi.fn()
    renderInspector(dispatch)

    await userEvent.setup().click(fitButton('Stretch'))

    const command = commandOfType<SetFurnitureFitParams>(dispatch, SET_FURNITURE_FIT)
    expect(command?.params).toEqual({
      floorId: FLOOR_ID,
      furnitureId: FURNITURE_ID,
      fit: 'stretch',
    })
  })

  it('dispatches setFurnitureFit with contain when Keep proportions is chosen', async () => {
    const dispatch = vi.fn()
    renderInspector(dispatch, { fit: 'stretch' })

    await userEvent.setup().click(fitButton('Keep proportions'))

    const command = commandOfType<SetFurnitureFitParams>(dispatch, SET_FURNITURE_FIT)
    expect(command?.params).toEqual({
      floorId: FLOOR_ID,
      furnitureId: FURNITURE_ID,
      fit: 'contain',
    })
  })

  it.each([
    ['Enter', '{Enter}'],
    ['space', ' '],
  ])('chooses Stretch from the keyboard with %s', async (_label, key) => {
    const dispatch = vi.fn()
    const user = userEvent.setup()
    renderInspector(dispatch)

    const stretch = fitButton('Stretch')
    for (let presses = 0; document.activeElement !== stretch && presses < MAX_TABS; presses += 1) {
      await user.tab()
    }
    expect(stretch).toHaveFocus()
    await user.keyboard(key)

    const fitCommands = dispatch.mock.calls.filter((call) => call[0]?.type === SET_FURNITURE_FIT)
    expect(fitCommands).toHaveLength(1)
    expect(fitCommands[0]?.[0].params.fit).toBe('stretch')
  })
})

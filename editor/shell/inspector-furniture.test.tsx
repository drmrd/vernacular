import { describe, it, expect, afterEach } from 'vitest'
import { screen, cleanup, act, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { placeFurniture } from '../../core'
import { buildFurniture } from '../plan/furniture-inspector-test-support'
import { renderInspector } from './inspector-test-support'
import { elementRefOf } from '../../core/elements/element-ref-test-support'

afterEach(cleanup)

function renderWithSelectedPiece() {
  const { selection, session } = renderInspector()
  act(() => {
    session.dispatch(placeFurniture('g', buildFurniture({ id: 'piece' })))
    selection.select(elementRefOf('furniture:piece'))
  })
  return session
}

describe('Inspector with a furniture piece selected', () => {
  it('keeps the piece on the floor and says why when a negative elevation is typed', async () => {
    const user = userEvent.setup()
    const session = renderWithSelectedPiece()

    const input = screen.getByLabelText('Elevation')
    await user.clear(input)
    await user.type(input, '-1{Enter}')

    const stored = session.getProject().floors[0]?.furniture?.find((f) => f.id === 'piece')
    expect(stored?.elevationZ).toBe(0)
    expect(screen.getByText('Elevation must be 0 or greater, up to 100 m')).toBeInTheDocument()
  })

  it('shows the floor elevation again in the Elevation field after an undo', async () => {
    const user = userEvent.setup()
    const session = renderWithSelectedPiece()

    const input = screen.getByLabelText('Elevation')
    await user.clear(input)
    await user.type(input, '9{Enter}')
    expect(screen.getByLabelText('Elevation')).toHaveValue('9')
    act(() => session.undo())

    expect(screen.getByLabelText('Elevation')).toHaveValue('0')
  })

  it('shows the restored height in the Height field after an undo', async () => {
    const user = userEvent.setup()
    const session = renderWithSelectedPiece()

    const input = screen.getByLabelText('Height')
    const initialHeight = input.getAttribute('value') ?? ''
    await user.clear(input)
    await user.type(input, '9{Enter}')
    expect(screen.getByLabelText('Height')).toHaveValue('9')
    act(() => session.undo())

    expect(screen.getByLabelText('Height')).toHaveValue(initialHeight)
  })

  it('keeps focus on the Stretch option after it is chosen from the keyboard', async () => {
    const user = userEvent.setup()
    renderWithSelectedPiece()

    const fit = screen.getByRole('group', { name: 'Fit' })
    const stretch = within(fit).getByRole('button', { name: 'Stretch' })
    stretch.focus()
    await user.keyboard('{Enter}')

    expect(
      within(screen.getByRole('group', { name: 'Fit' })).getByRole('button', { name: 'Stretch' }),
    ).toHaveFocus()
  })
})

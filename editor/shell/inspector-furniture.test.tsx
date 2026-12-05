import { describe, it, expect, afterEach } from 'vitest'
import { screen, cleanup, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createFurnitureInstance, placeFurniture } from '../../core'
import { renderInspector } from './inspector-test-support'

afterEach(cleanup)

describe('Inspector with a furniture piece selected', () => {
  it('keeps the piece on the floor and says why when a negative elevation is typed', async () => {
    const user = userEvent.setup()
    const piece = createFurnitureInstance({
      id: 'piece',
      assetRef: { scope: 'user', contentHash: 'h' },
      position: { x: 0, y: 0 },
      footprint: { width: 600, depth: 400 },
      height: 750,
      name: 'Chair',
    })
    const { selection, session } = renderInspector()
    act(() => {
      session.dispatch(placeFurniture('g', piece))
      selection.select('piece')
    })

    const input = screen.getByLabelText('Elevation')
    await user.clear(input)
    await user.type(input, '-1{Enter}')

    const stored = session.getProject().floors[0]?.furniture?.find((f) => f.id === 'piece')
    expect(stored?.elevationZ).toBe(0)
    expect(screen.getByText('Elevation must be 0 or greater, up to 100 m')).toBeInTheDocument()
  })
})

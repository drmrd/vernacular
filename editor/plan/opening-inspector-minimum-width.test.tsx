import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MIN_OPENING_WIDTH_MM, RESIZE_OPENING, type ProjectCommand } from '../../core'
import { renderInspector } from './opening-inspector-test-support'

afterEach(cleanup)

describe('a width typed below the narrowest opening', () => {
  it('is raised to the narrowest width before it is sent', async () => {
    const dispatch = vi.fn()
    const user = userEvent.setup()
    renderInspector(dispatch)

    const widthField = screen.getByLabelText(/width/i)
    await user.clear(widthField)
    await user.type(widthField, '0.01{Enter}')

    const sent = dispatch.mock.calls[0]?.[0] as ProjectCommand<typeof RESIZE_OPENING>
    expect(sent.params.dimensions.width).toBe(MIN_OPENING_WIDTH_MM)
  })
})

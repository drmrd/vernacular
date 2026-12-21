import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import {
  chipNamesInSection,
  renderEditorWithBuiltInTools,
} from './built-in-tools-editor-test-support'

describe('the Chimney chip', () => {
  it('sits in the Period group between Fireplace and Stairs', () => {
    renderEditorWithBuiltInTools()

    expect(chipNamesInSection('Period')).toEqual(['Fireplace', 'Chimney', 'Stairs', 'Bay window'])
  })

  it('is the only radio named Chimney', () => {
    renderEditorWithBuiltInTools()

    expect(screen.getAllByRole('radio', { name: 'Chimney' })).toHaveLength(1)
  })

  it('is available, where the Fireplace chip is still planned', () => {
    renderEditorWithBuiltInTools()
    const chimney = screen.getByRole('radio', { name: 'Chimney' })

    expect(chimney).not.toHaveAttribute('aria-disabled', 'true')
    expect(chimney.getAttribute('title') ?? '').not.toMatch(/planned/i)
    expect(screen.getByRole('radio', { name: 'Fireplace' })).toHaveAttribute(
      'aria-disabled',
      'true',
    )
  })

  it('checks once chosen, sets the plan cursor, and names the tool in the status bar', async () => {
    renderEditorWithBuiltInTools()
    const chimney = screen.getByRole('radio', { name: 'Chimney' })

    await userEvent.click(chimney)

    expect(chimney).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByLabelText('Floor plan').style.cursor).toBe('crosshair')
    expect(screen.getByLabelText('Active tool')).toHaveTextContent('Chimney')
  })
})

import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import {
  chipNamesInSection,
  renderEditorWithBuiltInTools,
} from './built-in-tools-editor-test-support'

describe('the Porch chip', () => {
  it('sits in the Draw group after the Roof chip', () => {
    renderEditorWithBuiltInTools()

    expect(chipNamesInSection('Draw').slice(-2)).toEqual(['Roof', 'Porch'])
  })

  it('is the only radio named Porch', () => {
    renderEditorWithBuiltInTools()

    expect(screen.getAllByRole('radio', { name: 'Porch' })).toHaveLength(1)
  })

  it('is available, not a planned placeholder', () => {
    renderEditorWithBuiltInTools()
    const porch = screen.getByRole('radio', { name: 'Porch' })

    expect(porch).not.toHaveAttribute('aria-disabled', 'true')
    expect(porch.getAttribute('title') ?? '').not.toMatch(/planned/i)
  })

  it('checks once chosen, sets the plan cursor, and names the tool in the status bar', async () => {
    renderEditorWithBuiltInTools()
    const porch = screen.getByRole('radio', { name: 'Porch' })

    await userEvent.click(porch)

    expect(porch).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByLabelText('Floor plan').style.cursor).toBe('crosshair')
    expect(screen.getByLabelText('Active tool')).toHaveTextContent('Porch')
  })
})

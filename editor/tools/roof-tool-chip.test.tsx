import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import {
  chipNamesInSection,
  renderEditorWithBuiltInTools,
} from './built-in-tools-editor-test-support'

describe('the Roof chip', () => {
  it('sits in the Draw group after the Opening chips and before the Porch chip', () => {
    renderEditorWithBuiltInTools()

    expect(chipNamesInSection('Draw')).toEqual(['Wall', 'Door', 'Window', 'Roof', 'Porch'])
  })

  it('checks once chosen, sets the plan cursor, and names the tool in the status bar', async () => {
    renderEditorWithBuiltInTools()
    const roof = screen.getByRole('radio', { name: 'Roof' })

    await userEvent.click(roof)

    expect(roof).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByLabelText('Floor plan').style.cursor).toBe('crosshair')
    expect(screen.getByLabelText('Active tool')).toHaveTextContent('Roof')
  })
})

import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import {
  chipNamesInSection,
  renderEditorWithBuiltInTools,
} from '../../tools/built-in-tools-editor-test-support'

describe('the Bay window chip', () => {
  it('sits in the Period group after Stairs', () => {
    renderEditorWithBuiltInTools()

    expect(chipNamesInSection('Period')).toEqual(['Fireplace', 'Chimney', 'Stairs', 'Bay window'])
  })

  it('is the only radio named Bay window, and is available', () => {
    renderEditorWithBuiltInTools()
    const chips = screen.getAllByRole('radio', { name: 'Bay window' })

    expect(chips).toHaveLength(1)
    expect(chips[0]).not.toHaveAttribute('aria-disabled', 'true')
  })

  it('checks once chosen, sets the plan cursor, and names the tool in the status bar', async () => {
    renderEditorWithBuiltInTools()
    const chip = screen.getByRole('radio', { name: 'Bay window' })

    await userEvent.click(chip)

    expect(chip).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByLabelText('Floor plan').style.cursor).toBe('crosshair')
    expect(screen.getByLabelText('Active tool')).toHaveTextContent('Bay window')
  })
})

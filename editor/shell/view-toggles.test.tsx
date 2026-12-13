import { describe, it, expect, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ViewModeProvider, type ViewMode } from '../viewport/view-mode'
import { ViewOverlayProvider, useViewOverlay } from '../viewport/view-overlay-context'
import { ViewToggles } from './view-toggles'

afterEach(cleanup)

function RoofLinesProbe() {
  return <output aria-label="roof lines state">{String(useViewOverlay().showRoofLines)}</output>
}

function renderToggles(mode: ViewMode) {
  render(
    <ViewModeProvider initial={mode}>
      <ViewOverlayProvider>
        <ViewToggles />
        <RoofLinesProbe />
      </ViewOverlayProvider>
    </ViewModeProvider>,
  )
}

describe('ViewToggles roof lines button', () => {
  it('shows a pressed Roof lines button after Dimensions', () => {
    renderToggles('plan')

    const names = screen.getAllByRole('button').map((button) => button.textContent)
    expect(names).toEqual(['Grid', 'Dimensions', 'Roof lines'])
    expect(screen.getByRole('button', { name: 'Roof lines' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('flips only its own pressed state and the roof lines state on a click', async () => {
    renderToggles('plan')

    await userEvent.click(screen.getByRole('button', { name: 'Roof lines' }))

    expect(screen.getByRole('button', { name: 'Roof lines' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
    expect(screen.getByLabelText('roof lines state')).toHaveTextContent('false')
    expect(screen.getByRole('button', { name: 'Grid' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Dimensions' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('is disabled and explains itself in the 3D-only view', () => {
    renderToggles('preview')

    const button = screen.getByRole('button', { name: 'Roof lines' })
    expect(button).toBeDisabled()
    expect(button).toHaveAttribute(
      'title',
      'Draws the roof lines over the plan. Switch to plan or split view to use it.',
    )
  })

  it.each<ViewMode>(['plan', 'split'])('is titled Roof lines with no shortcut in %s', (mode) => {
    renderToggles(mode)

    expect(screen.getByRole('button', { name: 'Roof lines' })).toHaveAttribute(
      'title',
      'Roof lines',
    )
  })
})

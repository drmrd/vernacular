import type { ReactElement } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

/** The 3D navigation toolbar button that opens the panel of display and view style toggles. */
export const DISPLAY_BUTTON_NAME = 'Display'

/** The Display button of the rendered 3D navigation toolbar. */
export function displayButton(): HTMLElement {
  return screen.getByRole('button', { name: DISPLAY_BUTTON_NAME })
}

/**
 * Opens the Display panel of the 3D navigation toolbar. The Surface edges and Aim guide toggles
 * and the View style group live in that panel and are not rendered while it is closed.
 */
export async function openDisplayPanel(): Promise<void> {
  await userEvent.click(displayButton())
}

/** Renders a 3D navigation toolbar and opens its Display panel. */
export async function renderWithDisplayOpen(toolbar: ReactElement): Promise<void> {
  render(toolbar)
  await openDisplayPanel()
}

import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Chimney } from '../../../core'
import { mountRoofTool, type MountRoofToolOptions } from '../roof/roof-tool-test-support'

export { GROUND_FLOOR_ID, UPPER_FLOOR_ID, planNotice } from '../roof/roof-tool-test-support'

/** The tool rail and the plan over the invented story, with the Chimney tool not yet armed. */
export function mountChimneyTool(options: MountRoofToolOptions = {}) {
  const mounted = mountRoofTool(options)
  return {
    ...mounted,
    /** The stacks of the project, in the order they were added. */
    chimneys: (): readonly Chimney[] => mounted.session.getProject().chimneys ?? [],
  }
}

/** Chooses the Chimney tool through its chip, then moves focus off the chip, as a user does. */
export async function armChimneyTool(): Promise<void> {
  await userEvent.click(screen.getByRole('radio', { name: 'Chimney' }))
  act(() => (document.activeElement as HTMLElement).blur())
}

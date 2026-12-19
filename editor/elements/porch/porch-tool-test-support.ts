import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Point, Porch } from '../../../core'
import { inMillimeters } from '../roof/roof-tool-plan-test-support'
import {
  GROUND_FLOOR_ID,
  mountRoofTool,
  WALL_THICKNESS_MM,
  type MountRoofToolOptions,
} from '../roof/roof-tool-test-support'

/** The y of the outer face of the invented story's front wall, which stands on y = 0. */
export const FRONT_FACE_MM = -WALL_THICKNESS_MM / 2

/** The corners of a porch in whole millimeters, ordered west to east and south to north. */
export function porchCorners(porch: Porch): Point[] {
  return inMillimeters(porch.outline.map((edge) => edge.start))
}

/** The invented story and its tool rail and plan, with the Porch tool not yet armed. */
export function mountPorchTool(options?: MountRoofToolOptions) {
  const mounted = mountRoofTool(options)
  const porchesOn = (floorId: string): readonly Porch[] =>
    mounted.session.getProject().floors.find((floor) => floor.id === floorId)?.porches ?? []
  return {
    ...mounted,
    /** The porches of the ground floor, in the order the floor holds them. */
    porches: (): readonly Porch[] => porchesOn(GROUND_FLOOR_ID),
    porchesOn,
  }
}

/** Chooses the Porch tool through its chip, then blurs the chip, which would own the arrow keys. */
export async function armPorchTool(): Promise<void> {
  await userEvent.click(screen.getByRole('radio', { name: 'Porch' }))
  act(() => (document.activeElement as HTMLElement).blur())
}

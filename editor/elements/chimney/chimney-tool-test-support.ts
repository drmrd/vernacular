import { act, fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  chimneyPoseAgainstWall,
  placedChimneyFootprint,
  wallFaceLines,
  type Chimney,
  type Point,
} from '../../../core'
import { inMillimeters } from '../roof/roof-tool-plan-test-support'
import {
  GROUND_FLOOR_ID,
  mountRoofTool,
  type MountRoofToolOptions,
} from '../roof/roof-tool-test-support'

export { liveRegionText, pressEscape } from '../roof/roof-tool-plan-test-support'
export { GROUND_FLOOR_ID, UPPER_FLOOR_ID, planNotice } from '../roof/roof-tool-test-support'

/** The tool rail and the plan over the invented story, with the Chimney tool not yet armed. */
export function mountChimneyTool(options: MountRoofToolOptions = {}) {
  const mounted = mountRoofTool(options)
  return {
    ...mounted,
    /** The ghost outline in whole plan millimeters, west to east, or `null` when none shows. */
    ghostCorners: (): Point[] | null => {
      const corners = mounted.outlineCorners()
      return corners === null ? null : inMillimeters(corners)
    },
    /** The pointer leaves the plan canvas. */
    leavePlan: (): void => {
      fireEvent.pointerLeave(screen.getByLabelText('Floor plan'))
    },
    /**
     * The corners, as `ghostCorners` gives them, of the stack a press at `point` sets on the ground
     * floor: the pose core gives over the story's wall faces within the live snap radius, else the
     * unturned stack centered on `point`.
     */
    stackWhereItSnaps: (point: Point): Point[] => {
      const walls =
        mounted.session.getProject().floors.find((floor) => floor.id === GROUND_FLOOR_ID)?.walls ??
        []
      const snapped = chimneyPoseAgainstWall(point, {
        faces: wallFaceLines(walls),
        toleranceMm: mounted.snapRadiusMm(),
      })
      return inMillimeters(placedChimneyFootprint(snapped ?? { position: point, rotation: 0 }))
    },
    /** The stacks of the project, in the order they were added. */
    chimneys: (): readonly Chimney[] => mounted.session.getProject().chimneys ?? [],
  }
}

/** Chooses the Chimney tool through its chip, then moves focus off the chip, as a user does. */
export async function armChimneyTool(): Promise<void> {
  await userEvent.click(screen.getByRole('radio', { name: 'Chimney' }))
  act(() => (document.activeElement as HTMLElement).blur())
}

const HALF_STACK_MM = 305

/** The corners, west to east and south to north, of the default stack centered on `center`. */
export function stackAround(center: Point): Point[] {
  return [
    { x: center.x - HALF_STACK_MM, y: center.y - HALF_STACK_MM },
    { x: center.x - HALF_STACK_MM, y: center.y + HALF_STACK_MM },
    { x: center.x + HALF_STACK_MM, y: center.y - HALF_STACK_MM },
    { x: center.x + HALF_STACK_MM, y: center.y + HALF_STACK_MM },
  ]
}

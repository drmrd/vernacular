import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Point, Porch } from '../../../core'
import { CANDIDATE_STEP_MM } from '../../plan/keyboard-candidate'
import { inMillimeters, press } from '../roof/roof-tool-plan-test-support'
import {
  GROUND_FLOOR_ID,
  mountRoofTool,
  WALL_THICKNESS_MM,
  type MountRoofToolOptions,
} from '../roof/roof-tool-test-support'

/** The y of the outer face of the invented story's front wall, which stands on y = 0. */
export const FRONT_FACE_MM = -WALL_THICKNESS_MM / 2

/** A press here lands on the front face, so a porch drawn from it stands against the wall. */
export const WEST_ON_FACE: Point = { x: 1000, y: FRONT_FACE_MM }

/** The far corner of the porch that stands against the front wall. */
export const EAST_OUT: Point = { x: 7000, y: -2500 }

/** The corners of a porch in whole millimeters, in the order of the porch's outline. */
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

/** Arrow keys that move the candidate by `dx` and `dy` millimeters, whole steps each. */
export async function nudgeCandidateBy(dx: number, dy: number): Promise<void> {
  await press(dx < 0 ? 'ArrowLeft' : 'ArrowRight', Math.abs(dx) / CANDIDATE_STEP_MM)
  await press(dy < 0 ? 'ArrowDown' : 'ArrowUp', Math.abs(dy) / CANDIDATE_STEP_MM)
}

/** Moves the candidate from the origin to the front face and sets the first corner there. */
export async function setFirstCornerOnTheFace(): Promise<void> {
  await nudgeCandidateBy(WEST_ON_FACE.x, WEST_ON_FACE.y)
  await press('Enter')
}

/** Sets both corners from the keyboard, so the porch stands against the front wall. */
export async function setPorchCornersFromTheFace(): Promise<void> {
  await setFirstCornerOnTheFace()
  await nudgeCandidateBy(EAST_OUT.x - WEST_ON_FACE.x, EAST_OUT.y - WEST_ON_FACE.y)
  await press('Enter')
}

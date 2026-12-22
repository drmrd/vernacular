import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Point, Roof } from '../../../core'
import { CANDIDATE_STEP_MM } from '../../plan/keyboard-candidate'
import { press } from '../../plan/plan-keyboard-test-support'

export { press, pressEscape, type KeyPressInit } from '../../plan/plan-keyboard-test-support'
export {
  canvasOfPlan,
  heldPointer,
  PlanProbe,
  planPointer,
  planProbeElement,
  type PressOptions,
  type Probed,
} from '../../plan/plan-pointer-test-support'

/** The points to whole millimeters, ordered west to east and south to north. */
export function inMillimeters(points: readonly Point[]): Point[] {
  return points
    .map(({ x, y }) => ({ x: Math.round(x), y: Math.round(y) }))
    .sort((a, b) => a.x - b.x || a.y - b.y)
}

/** The corners of a roof in whole millimeters, ordered west to east and south to north. */
export function roofCorners(roof: Roof): Point[] {
  return inMillimeters(roof.outline.map((edge) => edge.start))
}

/** The corners of the plan-axis rectangle with `first` and `second` opposite. */
export function axisRectangle(first: Point, second: Point): Point[] {
  return inMillimeters([first, { x: first.x, y: second.y }, second, { x: second.x, y: first.y }])
}

/** Arrow keys that move the candidate by `dx` and `dy` millimeters, whole steps each. */
export async function nudgeCandidateBy(dx: number, dy: number): Promise<void> {
  await press(dx < 0 ? 'ArrowLeft' : 'ArrowRight', Math.abs(dx) / CANDIDATE_STEP_MM)
  await press(dy < 0 ? 'ArrowDown' : 'ArrowUp', Math.abs(dy) / CANDIDATE_STEP_MM)
}

/** What the live region says once the invented story's first wall is the selected one. */
export const WALL_SELECTED = 'Selected Wall 1, 8.00 m'

/** Focuses the first wall's option in the selection list and presses Enter, which selects it. */
export async function pressEnterOnTheWallProxy(): Promise<void> {
  screen.getByRole('option', { name: /^Wall 1/ }).focus()
  await userEvent.keyboard('{Enter}')
}

/** Whether the tool chip of that name is the chosen one. */
export function toolIsChecked(name: string): boolean {
  return screen.getByRole('radio', { name }).getAttribute('aria-checked') === 'true'
}

/** The sentence in the plan's live region. */
export function liveRegionText(): string {
  return document.querySelector('.plan-overlay__live')?.textContent ?? ''
}

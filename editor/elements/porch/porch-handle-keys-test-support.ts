import { act, fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  formatAdaptiveLength,
  preferencesForUnits,
  type Point,
  type UnitSystem,
} from '../../../core'
import { porchAgainstTheFrontWall } from './porch-steps-test-support'

// The front porch: its west and east sides are 6000 mm apart, it stands on the face of the wall at
// y = -100, and its far edge is 2400 mm out from that face.
const WEST_MM = 1000
const EAST_MM = 7000
const WALL_FACE_MM = -100
const FAR_EDGE_MM = -2500
const NARROW_ACROSS_MM = 2400
const NARROW_UP_MM = 6000

/**
 * A porch against the front wall that is 2400 mm across the plan and 6000 mm up it, so the side
 * across the plan is the shorter one.
 */
export function narrowFrontPorch() {
  return porchAgainstTheFrontWall([
    { x: WEST_MM, y: WALL_FACE_MM },
    { x: WEST_MM + NARROW_ACROSS_MM, y: WALL_FACE_MM },
    { x: WEST_MM + NARROW_ACROSS_MM, y: WALL_FACE_MM - NARROW_UP_MM },
    { x: WEST_MM, y: WALL_FACE_MM - NARROW_UP_MM },
  ])
}

/** What the proxies of the eight handles of the front porch are called, side first. */
export const HANDLE_SIDES: readonly string[] = [
  'Northwest corner',
  'Northeast corner',
  'Southeast corner',
  'Southwest corner',
  'North edge',
  'East edge',
  'South edge',
  'West edge',
]

export function handleName(side: string): string {
  return `${side} of Porch 1`
}

/** Found by its label, because a search by role works out the name of every element of the shell. */
export function handleButton(side: string): HTMLElement {
  return screen.getByLabelText(handleName(side), { selector: 'button' })
}

/** The proxies of the handles that are on the plan right now, in document order. */
export function handleButtons(): HTMLElement[] {
  return screen.queryAllByRole('button', { name: /(corner|edge) of Porch 1$/ })
}

export function focusHandle(side: string): void {
  act(() => handleButton(side).focus())
}

/** One press and release of a key on the handle's proxy, as a keyboard user makes it. */
export async function pressOnHandle(side: string, key: string, shift = false): Promise<void> {
  focusHandle(side)
  const keys = shift ? `{Shift>}{${key}}{/Shift}` : `{${key}}`
  await userEvent.keyboard(keys)
}

/**
 * A key held down on the handle's proxy as a browser sends it: the first keydown and then `repeat`
 * ones. The key is still down afterwards, so `releaseOnHandle` ends the run.
 */
export function holdOnHandle(side: string, key: string, presses: number): void {
  focusHandle(side)
  for (let press = 0; press < presses; press += 1) {
    fireEvent.keyDown(handleButton(side), { key, repeat: press > 0 })
  }
}

/** More repeats of a key that is already held down on the handle's proxy. */
export function repeatOnHandle(side: string, key: string, presses: number): void {
  for (let press = 0; press < presses; press += 1) {
    fireEvent.keyDown(handleButton(side), { key, repeat: true })
  }
}

export function releaseOnHandle(side: string, key: string): void {
  fireEvent.keyUp(handleButton(side), { key })
}

/** The undo shortcut, as the browser sends it to the page. */
export function undoByKey(): void {
  fireEvent.keyDown(document.body, { key: 'z', ctrlKey: true })
}

/**
 * The corners of the front porch, ordered west to east and south to north, with its far edge
 * `farEdge` millimeters out from the plan origin and its east side at `east`.
 */
export function frontPorchCorners({
  farEdge = FAR_EDGE_MM,
  east = EAST_MM,
}: { farEdge?: number; east?: number } = {}): Point[] {
  return [
    { x: WEST_MM, y: farEdge },
    { x: WEST_MM, y: WALL_FACE_MM },
    { x: east, y: farEdge },
    { x: east, y: WALL_FACE_MM },
  ]
}

/**
 * The size sentence of a porch whose sides run `acrossMm` across the plan and `upMm` up it, in the
 * units of the project. The side across the plan comes first, even when it is the shorter one.
 */
export function sizeSentenceOf(
  acrossMm: number,
  upMm: number,
  units: UnitSystem = 'metric',
): string {
  const lengthOf = (mm: number): string => formatAdaptiveLength(mm, preferencesForUnits(units))
  return `Porch ${lengthOf(acrossMm)} by ${lengthOf(upMm)}`
}

/** The size sentence of the front porch whose far edge and east side are at the given places. */
export function sizeSentence({
  farEdge = FAR_EDGE_MM,
  east = EAST_MM,
  units = 'metric',
}: { farEdge?: number; east?: number; units?: UnitSystem } = {}): string {
  return sizeSentenceOf(east - WEST_MM, WALL_FACE_MM - farEdge, units)
}

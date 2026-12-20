import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect } from 'vitest'
import type { Point } from '../../../core'
import { CANDIDATE_STEP_MM } from '../../plan/keyboard-candidate'
import { wasKeystrokeClaimed } from '../../plan/keyboard-guard'
import {
  armRoofTool,
  cantedBayWalls,
  mountRoofTool,
  planNotice,
  type MountRoofToolOptions,
} from './roof-tool-test-support'

// The outer faces of the bay of `cantedBayWalls`, whose walls are 200 mm thick.
export const BAY_BACK_WEST: Point = { x: 2958.58, y: -100 }
export const BAY_FRONT_WEST: Point = { x: 3958.58, y: -1100 }
export const BAY_FRONT_EAST: Point = { x: 6041.42, y: -1100 }
export const BAY_BACK_EAST: Point = { x: 7041.42, y: -100 }
export const BAY_CORNERS: readonly Point[] = [
  BAY_BACK_WEST,
  BAY_FRONT_WEST,
  BAY_FRONT_EAST,
  BAY_BACK_EAST,
]
// Whole steps of the candidate that lie within the snap radius of the bay corners above.
export const KEY_BAY_BACK_WEST: Point = { x: 3000, y: -100 }
export const KEY_BAY_FRONT_WEST: Point = { x: 4000, y: -1100 }
export const KEY_BAY_FRONT_EAST: Point = { x: 6000, y: -1100 }
export const KEY_BAY_BACK_EAST: Point = { x: 7000, y: -100 }
export const KEY_BAY_CORNERS: readonly Point[] = [
  KEY_BAY_BACK_WEST,
  KEY_BAY_FRONT_WEST,
  KEY_BAY_FRONT_EAST,
  KEY_BAY_BACK_EAST,
]
// Open ground east of the house, where nothing snaps.
export const OPEN_FIRST: Point = { x: 10000, y: 1000 }
export const OPEN_SECOND: Point = { x: 13000, y: 1000 }
export const OPEN_THIRD: Point = { x: 11500, y: 3500 }
export const ORIGIN: Point = { x: 0, y: 0 }
export const CORNER_SET = 'Roof corner set'
export const CORNER_SET_ON_FACE = 'Roof corner set on a wall face'
export const CORNER_CLEARED = 'Roof corner cleared'
export const CORNER_REMOVED = 'Roof corner removed'
export const ROOF_PLACED = 'Roof placed'
export const TOO_FEW_CORNERS = 'A roof needs at least three corners'

/** The Roof tool armed in Corners over the invented house with a canted bay, no control focused. */
export async function mountInCorners(options: MountRoofToolOptions = {}) {
  const mounted = mountRoofTool({ walls: cantedBayWalls(), ...options })
  await armRoofTool()
  const group = screen.getByRole('radiogroup', { name: 'Shape' })
  await userEvent.click(within(group).getByRole('radio', { name: 'Corners' }))
  // The clicked radio keeps focus, and a focused radio owns the arrow keys it roves with.
  act(() => (document.activeElement as HTMLElement).blur())
  return mounted
}

/** Puts the keyboard focus on the Corners radio, where a click or the arrows of the Shape choice leave it. */
export function focusCornersRadio(): void {
  const group = screen.getByRole('radiogroup', { name: 'Shape' })
  act(() => within(group).getByRole('radio', { name: 'Corners' }).focus())
}

export type Mounted = Awaited<ReturnType<typeof mountInCorners>>

/** Presses a key on the window and waits until the keystroke is settled; says if a tool claimed it. */
export async function pressKey(key: string): Promise<{ readonly claimed: boolean }> {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
  await act(async () => {
    window.dispatchEvent(event)
    await new Promise((resolve) => setTimeout(resolve))
  })
  return { claimed: wasKeystrokeClaimed(event) }
}

export interface KeyPressOptions {
  /** True for the repeats a held key sends after its first keydown. */
  readonly repeat?: boolean
}

export async function press(key: string, times = 1, { repeat = false }: KeyPressOptions = {}) {
  for (let count = 0; count < times; count += 1) {
    await act(async () => {
      window.dispatchEvent(
        new KeyboardEvent('keydown', { key, repeat, bubbles: true, cancelable: true }),
      )
    })
  }
}

/** Presses a key on the window and returns whether its default action was left alone. */
export async function pressLeavesDefault(key: string): Promise<boolean> {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
  await act(async () => {
    window.dispatchEvent(event)
  })
  return !event.defaultPrevented
}

/** Arrow keys from where the candidate shows to the nearest step to `point`. */
export async function moveCandidateTo({ candidate }: Mounted, point: Point): Promise<void> {
  const from = candidate() ?? ORIGIN
  const across = Math.round((point.x - from.x) / CANDIDATE_STEP_MM)
  const up = Math.round((point.y - from.y) / CANDIDATE_STEP_MM)
  await press(across < 0 ? 'ArrowLeft' : 'ArrowRight', Math.abs(across))
  await press(up < 0 ? 'ArrowDown' : 'ArrowUp', Math.abs(up))
}

export async function setCornerAt(mounted: Mounted, point: Point): Promise<void> {
  await moveCandidateTo(mounted, point)
  await press('Enter')
}

export async function setCornersAt(mounted: Mounted, points: readonly Point[]): Promise<void> {
  for (const point of points) await setCornerAt(mounted, point)
}

/** The points in whole millimeters in the order given, with a rounded -0 turned into 0. */
export function inOrder(points: readonly Point[]): Point[] {
  return points.map(({ x, y }) => ({ x: Math.round(x) + 0, y: Math.round(y) + 0 }))
}

export function pressAll({ pressAt }: Mounted, points: readonly Point[]): void {
  for (const point of points) pressAt(point)
}

/** Two corners by the pointer, then Enter on the first: the outline is refused and both corners stay. */
export async function mountRefusedForTooFewCorners(options: MountRoofToolOptions = {}) {
  const mounted = await mountInCorners(options)
  mounted.pressAt(OPEN_FIRST)
  mounted.pressAt(OPEN_SECOND)
  await setCornerAt(mounted, OPEN_FIRST)
  expect(planNotice()).toBe(TOO_FEW_CORNERS)
  return mounted
}

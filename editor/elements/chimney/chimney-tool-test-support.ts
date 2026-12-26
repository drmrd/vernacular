import { act, fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  CHIMNEY_KIND_ID,
  chimneyPoseAgainstWall,
  elementKey,
  placedChimneyFootprint,
  wallFaceLines,
  type Chimney,
  type Point,
} from '../../../core'
import { CANDIDATE_STEP_MM } from '../../plan/keyboard-candidate'
import { canvasOfPlan, inMillimeters } from '../roof/roof-tool-plan-test-support'
import {
  GROUND_FLOOR_ID,
  mountRoofTool,
  type MountRoofToolOptions,
} from '../roof/roof-tool-test-support'

export { liveRegionText, pressEscape } from '../roof/roof-tool-plan-test-support'
export { GROUND_FLOOR_ID, UPPER_FLOOR_ID, planNotice } from '../roof/roof-tool-test-support'

/** `unreported` is a pointer event that carries no `pointerType` at all. */
export type TapPointerType = 'touch' | 'pen' | 'mouse' | 'unreported'

function pointerEvent(type: string, init: MouseEventInit, pointerType: TapPointerType): MouseEvent {
  const event = new MouseEvent(type, init)
  if (pointerType !== 'unreported') {
    Object.defineProperty(event, 'pointerType', { value: pointerType })
  }
  return event
}

/** The events of one tap, in the order a browser sends them; the pointer is not captured. */
function sendTap(
  canvas: HTMLElement,
  at: { clientX: number; clientY: number },
  pointerType: TapPointerType,
): void {
  const pointer = (type: string, init: MouseEventInit): void => {
    fireEvent(canvas, pointerEvent(type, { ...at, relatedTarget: null, ...init }, pointerType))
  }
  const mouse = (type: string, buttons: number): void => {
    fireEvent(canvas, new MouseEvent(type, { ...at, bubbles: true, button: 0, buttons }))
  }
  pointer('pointerover', { bubbles: true })
  pointer('pointerenter', { bubbles: false })
  pointer('pointerdown', { bubbles: true, button: 0, buttons: 1 })
  pointer('pointerup', { bubbles: true, button: 0, buttons: 0 })
  pointer('pointerout', { bubbles: true })
  pointer('pointerleave', { bubbles: false })
  mouse('mousedown', 1)
  mouse('mouseup', 0)
  mouse('click', 0)
}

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
      const ground = mounted.session
        .getProject()
        .floors.find((floor) => floor.id === GROUND_FLOOR_ID)
      const snapped = chimneyPoseAgainstWall(point, {
        faces: ground === undefined ? [] : wallFaceLines(ground),
        toleranceMm: mounted.snapRadiusMm(),
      })
      return inMillimeters(placedChimneyFootprint(snapped ?? { position: point, rotation: 0 }))
    },
    /**
     * A tap at `point` with no pointer move before it. With a `pointerType`, the events arrive as
     * a browser sends them for that pointer: it comes over the plan, presses, lifts, and goes out
     * again, then the compatibility mouse events follow. Without one, only the press and lift.
     */
    tapAt: (point: Point, pointerType?: TapPointerType): void => {
      if (pointerType === undefined) mounted.tapAt(point)
      else sendTap(canvasOfPlan(), mounted.clientOf(point), pointerType)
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

/** The tool rail and the plan over the invented story, with the Chimney tool armed. */
export async function mountArmed(options?: MountRoofToolOptions) {
  const mounted = mountChimneyTool(options)
  await armChimneyTool()
  return mounted
}

/** Presses a key on the window `times` times over. */
export async function press(
  key: string,
  times = 1,
  modifiers: KeyboardEventInit = {},
): Promise<void> {
  for (let count = 0; count < times; count += 1) {
    await act(async () => {
      window.dispatchEvent(
        new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...modifiers }),
      )
    })
  }
}

/** Arrow keys from where the candidate shows to `point`, which is a whole number of steps away. */
export async function moveCandidateTo(candidate: () => Point | null, point: Point): Promise<void> {
  const from = candidate() ?? { x: 0, y: 0 }
  const across = (point.x - from.x) / CANDIDATE_STEP_MM
  const up = (point.y - from.y) / CANDIDATE_STEP_MM
  await press(across < 0 ? 'ArrowLeft' : 'ArrowRight', Math.abs(across))
  await press(up < 0 ? 'ArrowDown' : 'ArrowUp', Math.abs(up))
}

export function holdAlt(): void {
  act(() => {
    fireEvent.keyDown(window, { key: 'Alt', altKey: true })
  })
}

export function releaseAlt(): void {
  act(() => {
    fireEvent.keyUp(window, { key: 'Alt', altKey: false })
  })
}

export function keyOf(chimney: Chimney): string {
  return elementKey({ kind: CHIMNEY_KIND_ID, id: chimney.id })
}

/** The corners, as `ghostCorners` gives them, of the default stack at `center` turned to `rotation`. */
export function stackTurnedAt(center: Point, rotation: number): Point[] {
  return inMillimeters(placedChimneyFootprint({ position: center, rotation }))
}

/** The center of a stack in whole millimeters. */
export function roundedPosition(chimney: { readonly position: Point }): Point {
  return { x: Math.round(chimney.position.x), y: Math.round(chimney.position.y) }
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

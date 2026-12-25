import type { PointerEvent } from 'react'
import type { Point } from '../../core'
import { isMacPlatform } from '../commands/keybinding'
import { screenToWorld, type ScreenPoint, type Viewport } from './viewport'

export const PRIMARY_BUTTON = 0

/** True for a press that may act on the plan. On a Mac, Control makes it a secondary click. */
export function isPrimaryPress(event: { button: number; ctrlKey: boolean }): boolean {
  return event.button === PRIMARY_BUTTON && !(event.ctrlKey && isMacPlatform())
}

/**
 * Position of a pointer or wheel event in the canvas backing-store coordinate
 * space. The displayed-rect offset is scaled by the backing store size over the
 * displayed CSS size, so a stretched (`rect` larger than `width`/`height`)
 * canvas still maps the cursor to the correct backing-store pixel.
 */
export function eventToCanvas(
  event: { clientX: number; clientY: number },
  canvas: HTMLCanvasElement,
): ScreenPoint {
  const rect = canvas.getBoundingClientRect()
  return {
    x: (event.clientX - rect.left) * (canvas.width / rect.width),
    y: (event.clientY - rect.top) * (canvas.height / rect.height),
  }
}

export function eventToWorld(event: PointerEvent<HTMLCanvasElement>, viewport: Viewport): Point {
  return screenToWorld(eventToCanvas(event, event.currentTarget), viewport)
}

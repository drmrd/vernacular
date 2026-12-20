import './plan-overlay.css'
import type { KeyboardEvent, ReactElement } from 'react'
import type { Point } from '../../core'
import type { ElementHandle } from '../elements/element-handles'
import { arrowStep } from './selection-key-actions'
import { worldToScreen, type Viewport } from './viewport'

export interface ElementHandleProxiesProps {
  handles: readonly ElementHandle[]
  /** The name of the element, for example "Porch 1". */
  elementLabel: string
  viewport: Viewport
  /** An arrow key: how far it moves the handle on the plan, and whether it repeats a key held down. */
  onMove: (handle: ElementHandle, step: Point, held: boolean) => void
  onEscape: () => void
}

/** The keys with a modifier other than Shift belong to the browser and to assistive technology. */
function hasForeignModifier(event: KeyboardEvent): boolean {
  return event.altKey || event.ctrlKey || event.metaKey
}

/** Keeps the key from scrolling the page and from the keys of the editor. */
function claim(event: KeyboardEvent): void {
  event.preventDefault()
  event.stopPropagation()
}

/**
 * One button for each handle of the selected element, over the handle on the plan, for the keyboard
 * and for assistive technology. An arrow key moves the focused handle as it nudges a selection, and
 * Escape leaves the handles.
 */
export function ElementHandleProxies({
  handles,
  elementLabel,
  viewport,
  onMove,
  onEscape,
}: ElementHandleProxiesProps): ReactElement {
  function handleKeyDown(event: KeyboardEvent, handle: ElementHandle): void {
    const step = hasForeignModifier(event) ? null : arrowStep(event)
    if (step === null && event.key !== 'Escape') return
    claim(event)
    if (step === null) onEscape()
    else onMove(handle, step, event.repeat)
  }

  return (
    <>
      {handles.map((handle) => {
        const screen = worldToScreen(handle.point, viewport)
        return (
          <button
            key={handle.id}
            type="button"
            aria-label={`${handle.label} of ${elementLabel}`}
            className="plan-overlay__handle"
            style={{ position: 'absolute', left: screen.x, top: screen.y }}
            onKeyDown={(event) => handleKeyDown(event, handle)}
          />
        )
      })}
    </>
  )
}

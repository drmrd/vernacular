import './plan-overlay.css'
import { useId, type KeyboardEvent, type ReactElement, type Ref } from 'react'
import { ReasonDescription } from '../../bridge'
import type { Point } from '../../core'
import type { ElementHandle } from '../elements/element-handles'
import { hasForeignModifier } from './keyboard-guard'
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
  /** The element around the buttons, which stand in it in the order of the handles. */
  containerRef?: Ref<HTMLDivElement>
}

/** What every handle says about the keys that move it. */
const KEYS_DESCRIPTION = 'Arrow keys move it, with Shift by more'

/** Keeps the key from scrolling the page and from the keys of the editor. */
function claim(event: KeyboardEvent): void {
  event.preventDefault()
  event.stopPropagation()
}

/**
 * One button for each handle of the selected element, over the handle on the plan, for the keyboard
 * and for assistive technology. An arrow key moves the focused handle as it nudges a selection, and
 * Escape leaves the handles. The buttons stand in one application element, so that a screen reader
 * passes the arrow keys to them, and each is described by the keys that move it.
 */
export function ElementHandleProxies({
  handles,
  elementLabel,
  viewport,
  onMove,
  onEscape,
  containerRef,
}: ElementHandleProxiesProps): ReactElement {
  function handleKeyDown(event: KeyboardEvent, handle: ElementHandle): void {
    const step = hasForeignModifier(event) ? null : arrowStep(event)
    if (step === null && event.key !== 'Escape') return
    claim(event)
    if (step === null) onEscape()
    else onMove(handle, step, event.repeat)
  }

  const descriptionId = useId()

  return (
    <div ref={containerRef} role="application" aria-label={`Handles of ${elementLabel}`}>
      <ReasonDescription id={descriptionId} reason={KEYS_DESCRIPTION} />
      {handles.map((handle) => {
        const screen = worldToScreen(handle.point, viewport)
        return (
          <button
            key={handle.id}
            type="button"
            aria-label={`${handle.label} of ${elementLabel}`}
            aria-describedby={descriptionId}
            className="plan-overlay__handle"
            style={{ position: 'absolute', left: screen.x, top: screen.y }}
            onKeyDown={(event) => handleKeyDown(event, handle)}
          />
        )
      })}
    </div>
  )
}

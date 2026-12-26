import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent, MouseEvent, ReactNode, RefObject } from 'react'

/**
 * Where the open panel sits in the viewport: its top at the Display button's bottom edge and
 * its right edge under the button's, so it opens leftward over the 3D pane. It also keeps the
 * button's own left and top edges, so a later scroll can tell whether the button moved.
 */
interface PanelPlacement {
  top: number
  right: number
  buttonLeft: number
  buttonTop: number
}

/** Sub-pixel slack when comparing the button's position against where the panel was placed. */
const BUTTON_MOVE_THRESHOLD_PX = 0.5

/**
 * The toolbar scrolls its overflow, which would clip an absolutely positioned panel, so the
 * panel is fixed to the viewport and placed from the button's rectangle when it opens.
 */
function placementBelow(button: HTMLElement): PanelPlacement {
  const rect = button.getBoundingClientRect()
  return {
    top: rect.bottom,
    right: document.documentElement.clientWidth - rect.right,
    buttonLeft: rect.left,
    buttonTop: rect.top,
  }
}

/** Calls `onDismiss` on any pointer press that lands outside every one of the given elements. */
function useDismissOnOutsidePointer(
  active: boolean,
  insideRefs: ReadonlyArray<RefObject<HTMLElement | null>>,
  onDismiss: () => void,
) {
  useEffect(() => {
    if (!active) return undefined
    const handlePointerDown = (event: PointerEvent) => {
      const { target } = event
      if (!(target instanceof Node)) return
      if (insideRefs.some((ref) => ref.current?.contains(target))) return
      onDismiss()
    }
    document.addEventListener('pointerdown', handlePointerDown)
    return () => document.removeEventListener('pointerdown', handlePointerDown)
  }, [active, insideRefs, onDismiss])
}

/**
 * Closes the open panel when the window resizes or a scroll moves the Display button away from
 * where the panel was placed. A scroll that leaves the button in place keeps the panel open.
 */
function useDismissOnToolbarMove(
  placement: PanelPlacement | null,
  buttonRef: RefObject<HTMLElement | null>,
  onDismiss: () => void,
) {
  useEffect(() => {
    if (!placement) return undefined
    const handleScroll = (event: Event) => {
      const { target } = event
      const button = buttonRef.current
      if (!(target instanceof Node) || !button || !target.contains(button)) return
      const rect = button.getBoundingClientRect()
      const moved =
        Math.abs(rect.left - placement.buttonLeft) > BUTTON_MOVE_THRESHOLD_PX ||
        Math.abs(rect.top - placement.buttonTop) > BUTTON_MOVE_THRESHOLD_PX
      if (moved) onDismiss()
    }
    window.addEventListener('resize', onDismiss)
    document.addEventListener('scroll', handleScroll, true)
    return () => {
      window.removeEventListener('resize', onDismiss)
      document.removeEventListener('scroll', handleScroll, true)
    }
  }, [placement, buttonRef, onDismiss])
}

/** The Display menu's open state, its panel placement, and the handlers that open and close it. */
function useDisplayMenu() {
  const [placement, setPlacement] = useState<PanelPlacement | null>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const insideRefs = useMemo(() => [buttonRef, panelRef], [])
  const close = useCallback(() => setPlacement(null), [])
  const open = placement !== null
  useDismissOnOutsidePointer(open, insideRefs, close)
  useDismissOnToolbarMove(placement, buttonRef, close)

  const toggle = (event: MouseEvent<HTMLButtonElement>) => {
    setPlacement(open ? null : placementBelow(event.currentTarget))
  }
  // A key does one thing for as long as it is held: a repeated Enter does not press the button
  // again, and the repeat of the Escape that closed the panel stays off the selection.
  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Enter' && event.repeat && event.target === buttonRef.current) {
      event.preventDefault()
    }
    if (event.key === 'Escape' && event.repeat && !open) {
      event.stopPropagation()
    }
    if (event.key !== 'Escape' || !open) return
    event.stopPropagation()
    event.preventDefault()
    close()
    buttonRef.current?.focus()
  }
  return { placement, open, buttonRef, panelRef, toggle, handleKeyDown }
}

/** The muted caret that marks the Display button as a disclosure; it flips while open. */
function DisclosureCaret({ open }: { open: boolean }) {
  return (
    <span
      className={['scene-nav-toolbar__caret', open && 'is-open'].filter(Boolean).join(' ')}
      aria-hidden="true"
    >
      ▾
    </span>
  )
}

interface SceneDisplayMenuProps {
  /** The groups the panel holds: the display options and the view style. */
  children: ReactNode
}

/**
 * The toolbar's Display disclosure: one button in the secondary tier that opens a panel
 * holding the display-option and view-style groups, so those toggles take no toolbar row of
 * their own. The panel stays open while its toggles are used and closes on Escape from the
 * button or the panel (focus goes back to the button), on a window resize or a scroll outside
 * the panel, on a pointer press outside it and the button, or when the button is activated
 * again.
 */
export function SceneDisplayMenu({ children }: SceneDisplayMenuProps) {
  const { placement, open, buttonRef, panelRef, toggle, handleKeyDown } = useDisplayMenu()
  const panelId = useId()
  return (
    <div
      className="scene-nav-toolbar__display-menu scene-nav-toolbar__secondary"
      onKeyDown={handleKeyDown}
    >
      <button
        ref={buttonRef}
        type="button"
        className="scene-nav-toolbar__btn"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={toggle}
      >
        Display
        <DisclosureCaret open={open} />
      </button>
      {placement ? (
        <div
          ref={panelRef}
          id={panelId}
          className="scene-nav-toolbar__display-panel"
          style={{ top: placement.top, right: placement.right }}
        >
          {children}
        </div>
      ) : null}
    </div>
  )
}

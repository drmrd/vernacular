import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent, MouseEvent, ReactNode, RefObject } from 'react'

/**
 * Where the open panel sits in the viewport: its top at the Display button's bottom edge and
 * its right edge under the button's, so it opens leftward over the 3D pane.
 */
interface PanelPlacement {
  top: number
  right: number
}

/**
 * The toolbar scrolls its overflow, which would clip an absolutely positioned panel, so the
 * panel is fixed to the viewport and placed from the button's rectangle when it opens.
 */
function placementBelow(button: HTMLElement): PanelPlacement {
  const rect = button.getBoundingClientRect()
  return { top: rect.bottom, right: document.documentElement.clientWidth - rect.right }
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

/** Closes the open panel when the window resizes or a scroll can move the Display button. */
function useDismissOnToolbarMove(
  active: boolean,
  buttonRef: RefObject<HTMLElement | null>,
  onDismiss: () => void,
) {
  useEffect(() => {
    if (!active) return undefined
    const handleScroll = (event: Event) => {
      const { target } = event
      if (!(target instanceof Node) || !buttonRef.current) return
      if (target.contains(buttonRef.current)) onDismiss()
    }
    window.addEventListener('resize', onDismiss)
    document.addEventListener('scroll', handleScroll, true)
    return () => {
      window.removeEventListener('resize', onDismiss)
      document.removeEventListener('scroll', handleScroll, true)
    }
  }, [active, buttonRef, onDismiss])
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
  useDismissOnToolbarMove(open, buttonRef, close)

  const toggle = (event: MouseEvent<HTMLButtonElement>) => {
    setPlacement(open ? null : placementBelow(event.currentTarget))
  }
  const closeOnEscape = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || !open) return
    event.stopPropagation()
    event.preventDefault()
    close()
    buttonRef.current?.focus()
  }
  return { placement, open, buttonRef, panelRef, toggle, closeOnEscape }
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
  const { placement, open, buttonRef, panelRef, toggle, closeOnEscape } = useDisplayMenu()
  const panelId = useId()
  return (
    <div
      className="scene-nav-toolbar__display-menu scene-nav-toolbar__secondary"
      onKeyDown={closeOnEscape}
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

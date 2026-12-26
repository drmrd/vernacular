import { useEffect, useRef, useState, type FC, type KeyboardEvent, type RefObject } from 'react'

import { useKeptFocus } from '../../bridge'
import { Button, isComposingKey, isRepeatedEnter } from '../design-system'
import { UnderlayRow, type UnderlayPanelProps } from './underlay-panel'
import '../design-system/menu-surface.css'
import './underlay-menu.css'

interface DismissOnOutsidePointerOptions {
  active: boolean
  rootRef: RefObject<HTMLDivElement | null>
  close: () => void
}

// Close the flyout when a pointer goes down outside the menu root, mirroring
// the dropdown dismissal pattern used elsewhere in the shell. The listener is
// attached only while the caller reports the dismissal as active.
function useDismissOnOutsidePointer({
  active,
  rootRef,
  close,
}: DismissOnOutsidePointerOptions): void {
  useEffect(() => {
    if (!active) {
      return
    }
    const onPointerDown = (event: PointerEvent) => {
      const root = rootRef.current
      if (root && event.target instanceof Node && !root.contains(event.target)) {
        close()
      }
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
    }
  }, [active, rootRef, close])
}

// "Load image" takes the focus when the flyout opens, and again when the focused
// control goes away, as the row of a removed underlay does.
function useLoadImageFocus() {
  const loadImageRef = useRef<HTMLButtonElement>(null)
  useEffect(() => loadImageRef.current?.focus(), [])
  const keptFocus = useKeptFocus<HTMLUListElement>(() => loadImageRef.current?.focus())
  return { loadImageRef, keptFocus }
}

// Forward the two co-dependent calibration props together or not at all,
// satisfying exactOptionalPropertyTypes without splitting them apart.
function calibrationPropsOf({
  knownDistance,
  onKnownDistanceChange,
}: Pick<UnderlayPanelProps, 'knownDistance' | 'onKnownDistanceChange'>) {
  return knownDistance !== undefined && onKnownDistanceChange !== undefined
    ? { knownDistance, onKnownDistanceChange }
    : {}
}

// Escape goes no further than the open flyout, so that it does not also cancel the
// work on the plan, and neither does a repeat of the Escape that closed it. An Escape
// inside a text composition belongs to the input method. A repeat of a held Enter
// presses nothing, so that the press that opened the flyout does not also load an image.
function answerFlyoutKey(event: KeyboardEvent, open: boolean, close: () => void): void {
  if (isRepeatedEnter(event)) {
    event.preventDefault()
  }
  if (event.key !== 'Escape' || isComposingKey(event)) {
    return
  }
  if (open || event.repeat) {
    event.stopPropagation()
  }
  if (open) {
    close()
  }
}

interface UnderlayMenuListProps extends UnderlayPanelProps {
  onLoadImageClick: () => void
}

// The flyout body: a Load image action followed by one row per underlay.
const UnderlayMenuList: FC<UnderlayMenuListProps> = ({
  floorId,
  underlays,
  dispatch,
  onCalibrate,
  onLoadImageClick,
  armedUnderlayId,
  ...calibration
}) => {
  const { loadImageRef, keptFocus } = useLoadImageFocus()
  return (
    // The tabindex keeps the focus inside the flyout when its padding is pressed.
    <ul className="underlay-menu__list ds-menu-surface" role="menu" tabIndex={-1} {...keptFocus}>
      <li role="none">
        <Button
          ref={loadImageRef}
          role="menuitem"
          className="ds-menu-surface__row"
          onClick={onLoadImageClick}
        >
          Load image
        </Button>
      </li>
      {underlays.map((underlay, index) => (
        <li key={underlay.id} role="none">
          <UnderlayRow
            floorId={floorId}
            underlay={underlay}
            label={`Underlay ${index + 1}`}
            dispatch={dispatch}
            onCalibrate={onCalibrate}
            calibrating={underlay.id === armedUnderlayId}
            {...calibrationPropsOf(calibration)}
          />
        </li>
      ))}
    </ul>
  )
}

// A low-prominence launcher for the underlay controls, pinned to the tool rail.
// The trigger carries an "Underlay" label and the standard dropdown a11y
// attributes; clicking it opens a flyout with the underlay actions.
export const UnderlayMenu: FC<UnderlayPanelProps> = (props) => {
  const { onLoadImage, armedUnderlayId } = props
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const calibrationIsArmed = armedUnderlayId !== null && armedUnderlayId !== undefined
  const close = () => setOpen(false)
  const closeToButton = () => {
    buttonRef.current?.focus()
    close()
  }
  // An armed calibration is measured by two clicks on the canvas, both of which
  // land outside the menu root, so dismissing on those would cancel it.
  useDismissOnOutsidePointer({ active: open && !calibrationIsArmed, rootRef, close })
  return (
    <div
      className="underlay-menu"
      ref={rootRef}
      onKeyDown={(event) => answerFlyoutKey(event, open, closeToButton)}
    >
      <Button
        ref={buttonRef}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <span aria-hidden="true">▦</span>
        Underlay
      </Button>
      {open ? (
        <UnderlayMenuList
          {...props}
          onLoadImageClick={() => {
            closeToButton()
            onLoadImage()
          }}
        />
      ) : null}
    </div>
  )
}

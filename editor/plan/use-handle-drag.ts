import { useRef, useState, type PointerEvent, type RefObject } from 'react'
import { distance, midpoint, translatePoint, type Point } from '../../core'
import { pressBecameDrag } from './drag-threshold'
import {
  isSamePlace,
  snappedPlace,
  type FaceHandle,
  type FaceShape,
  type SnapTargets,
} from './face-diagram-geometry'
import { isPrimaryPress } from './plan-pointer'
import type { ScreenPoint } from './viewport'

const SNAP_REACH_PX = 6

type HandlePointerEvent = PointerEvent<HTMLButtonElement>

interface HeldHandle {
  readonly handle: FaceHandle
  readonly pointerId: number
  /** The button that has the pointer capture. */
  readonly button: HTMLButtonElement
  readonly press: ScreenPoint
  /** Where the drag has the handle, or null before the press became a drag. */
  readonly place: Point | null
}

/** The button whose center is nearest to the press, since the one on top can cover the others. */
function nearestButton({ currentTarget, clientX, clientY }: HandlePointerEvent): HTMLButtonElement {
  const distanceTo = (button: HTMLButtonElement): number => {
    const { left, right, top, bottom } = button.getBoundingClientRect()
    const center = midpoint({ x: left, y: top }, { x: right, y: bottom })
    return distance(center, { x: clientX, y: clientY })
  }
  const buttons = currentTarget.parentElement?.querySelectorAll('button') ?? []
  return [...buttons].reduce(
    (nearest, button) => (distanceTo(button) < distanceTo(nearest) ? button : nearest),
    currentTarget,
  )
}

/** The place that a drag to the pointer gives the held handle. */
function draggedPlace(
  { handle, press }: HeldHandle,
  pointer: ScreenPoint,
  { targets, mmPerPixel }: { targets: SnapTargets; mmPerPixel: number },
): Point {
  const point = translatePoint(handle.at, {
    x: Math.round((pointer.x - press.x) * mmPerPixel),
    y: Math.round((press.y - pointer.y) * mmPerPixel),
  })
  return snappedPlace(handle, { point, targets }, SNAP_REACH_PX * mmPerPixel)
}

/**
 * The handle that a pointer holds, and the shape that the drag draws. The ref answers at once,
 * before the next render.
 */
function useHeldHandle() {
  const held = useRef<HeldHandle | null>(null)
  const [draft, setDraft] = useState<FaceShape | null>(null)

  const heldBy = ({ pointerId }: HandlePointerEvent): HeldHandle | null =>
    held.current?.pointerId === pointerId ? held.current : null

  const cancel = (): void => {
    held.current = null
    setDraft(null)
  }

  const cancelBy = (event: HandlePointerEvent): void => {
    if (heldBy(event) !== null) cancel()
  }

  /** A capture that moves to another button is lost by the old one after the new drag began. */
  const loseCapture = (event: HandlePointerEvent): void => {
    if (heldBy(event)?.button === event.currentTarget) cancel()
  }

  return { held, draft, setDraft, heldBy, cancel, cancelBy, loseCapture }
}

interface HandleDragOptions {
  drawing: RefObject<SVGSVGElement | null>
  /** The handles of the shape as it is, without the draft. */
  handles: readonly FaceHandle[]
  targets: SnapTargets
  onChange: (shape: FaceShape) => void
}

/**
 * The drag of one handle. The drawing follows it through `draft`, and the shape changes once, on
 * release.
 */
export function useHandleDrag({ drawing, handles, targets, onChange }: HandleDragOptions) {
  const { held, setDraft, heldBy, ...rest } = useHeldHandle()
  const { cancel } = rest

  const press = (event: HandlePointerEvent): void => {
    if (held.current !== null && heldBy(event) === null) return
    cancel()
    if (!isPrimaryPress(event)) return
    const { pointerId, clientX, clientY } = event
    const button = nearestButton(event)
    const handle = handles.find(({ id }) => id === button.dataset.handle)
    if (handle === undefined) return
    // The browser would otherwise move the focus to the button on top.
    event.preventDefault()
    button.focus()
    button.setPointerCapture(pointerId)
    held.current = { handle, pointerId, button, press: { x: clientX, y: clientY }, place: null }
  }

  const move = (event: HandlePointerEvent): void => {
    const drag = heldBy(event)
    if (drag === null || drawing.current === null) return
    const pointer = { x: event.clientX, y: event.clientY }
    if (drag.place === null && !pressBecameDrag(drag.press, pointer, event.pointerType)) return
    const mmPerPixel = targets.face.widthMm / drawing.current.getBoundingClientRect().width
    const place = draggedPlace(drag, pointer, { targets, mmPerPixel })
    held.current = { ...drag, place }
    setDraft(drag.handle.shapeAt(place))
  }

  const release = (event: HandlePointerEvent): void => {
    const drag = heldBy(event)
    if (drag === null) return
    cancel()
    const { handle, place } = drag
    if (place !== null && !isSamePlace(place, handle.at)) onChange(handle.shapeAt(place))
  }

  return { ...rest, isHeld: () => held.current !== null, press, move, release }
}

export type HandleDrag = ReturnType<typeof useHandleDrag>

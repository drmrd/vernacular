import './face-diagram.css'
import './plan-overlay.css'
import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactElement,
  type RefObject,
} from 'react'
import { ReasonDescription } from '../../bridge'
import {
  formatLength,
  lengthFormatOptions,
  translatePoint,
  type FacePolygon,
  type Point,
  type UnitPreferences,
} from '../../core'
import { pressBecameDrag } from './drag-threshold'
import {
  cornersOfRectangle,
  cornersOfShape,
  handlesOf,
  snappedPlace,
  type CornerEdit,
  type FaceExtent,
  type FaceHandle,
  type FaceRectangle,
  type FaceShape,
  type SnapTargets,
} from './face-diagram-geometry'
import { hasForeignModifier } from './keyboard-guard'
import { isPrimaryPress } from './plan-pointer'
import type { ScreenPoint } from './viewport'

export interface FaceDiagramProps {
  /** The extent of the face, in millimeters. */
  face: FaceExtent
  /** Doors and windows, as rectangles in face millimeters. */
  openings: readonly FaceRectangle[]
  /** The other areas on the face, drawn faintly. */
  others: readonly FacePolygon[]
  /** The edited part, resolved to face millimeters. */
  shape: FaceShape
  /** Called once at the end of a drag and once for each key that changes the shape. */
  onChange: (shape: FaceShape) => void
  preferences: UnitPreferences
}

const STEP_MM = 10
const SHIFT_STEP_MM = 100
const SNAP_REACH_PX = 6
/** Keeps the drawing of a tall, narrow face from filling the inspector. */
const LARGEST_HEIGHT = '16rem'

const ARROWS: ReadonlyMap<string, Point> = new Map([
  ['ArrowUp', { x: 0, y: 1 }],
  ['ArrowDown', { x: 0, y: -1 }],
  ['ArrowLeft', { x: -1, y: 0 }],
  ['ArrowRight', { x: 1, y: 0 }],
])

const REMOVAL_KEYS: ReadonlySet<string> = new Set(['Delete', 'Backspace'])

const KEYS_DESCRIPTION = {
  band: 'Arrow keys move it, with Shift by more',
  outline:
    'Arrow keys move it, with Shift by more. Enter on an edge adds a corner, and Delete removes a corner',
}

const percentage = (part: number, whole: number): string => `${(part / whole) * 100}%`

const isSamePlace = (one: Point, other: Point): boolean => one.x === other.x && one.y === other.y

/** Keeps the key from scrolling the page and from the shortcuts of the editor. */
function claim(event: KeyboardEvent): void {
  event.preventDefault()
  event.stopPropagation()
}

type HandlePointerEvent = PointerEvent<HTMLButtonElement>

interface HeldHandle {
  readonly handle: FaceHandle
  readonly pointerId: number
  readonly press: ScreenPoint
  /** Where the drag has the handle, or null before the press became a drag. */
  readonly place: Point | null
}

interface HandleDragOptions {
  drawing: RefObject<SVGSVGElement | null>
  targets: SnapTargets
  onChange: (shape: FaceShape) => void
}

/**
 * The drag of one handle. The drawing follows it through `draft`, and the shape changes once, on
 * release. The ref answers at once, before the next render.
 */
function useHandleDrag({ drawing, targets, onChange }: HandleDragOptions) {
  const held = useRef<HeldHandle | null>(null)
  const [draft, setDraft] = useState<FaceShape | null>(null)

  const heldBy = ({ pointerId }: HandlePointerEvent): HeldHandle | null =>
    held.current?.pointerId === pointerId ? held.current : null

  const cancel = (): void => {
    held.current = null
    setDraft(null)
  }

  const press = (event: HandlePointerEvent, handle: FaceHandle): void => {
    if (!isPrimaryPress(event)) return
    const { currentTarget, pointerId, clientX, clientY } = event
    currentTarget.focus()
    currentTarget.setPointerCapture(pointerId)
    held.current = { handle, pointerId, press: { x: clientX, y: clientY }, place: null }
  }

  const move = (event: HandlePointerEvent): void => {
    const drag = heldBy(event)
    if (drag === null || drawing.current === null) return
    const pointer = { x: event.clientX, y: event.clientY }
    if (drag.place === null && !pressBecameDrag(drag.press, pointer, event.pointerType)) return
    const mmPerPixel = targets.face.widthMm / drawing.current.getBoundingClientRect().width
    const point = translatePoint(drag.handle.at, {
      x: Math.round((pointer.x - drag.press.x) * mmPerPixel),
      y: Math.round((drag.press.y - pointer.y) * mmPerPixel),
    })
    const place = snappedPlace(drag.handle, { point, targets }, SNAP_REACH_PX * mmPerPixel)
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

  return { draft, isHeld: () => held.current !== null, press, move, release, cancel }
}

type HandleDrag = ReturnType<typeof useHandleDrag>

/** Changes the corners of the shape, says so, and then puts the focus on the handle to go on from. */
function useCornerEdits(shape: FaceShape, onChange: (shape: FaceShape) => void) {
  const handlesRef = useRef<HTMLDivElement>(null)
  const nextFocus = useRef<string | null>(null)
  const [announcement, setAnnouncement] = useState('')

  useEffect(() => {
    if (nextFocus.current === null) return
    handlesRef.current?.querySelector<HTMLElement>(`[data-handle="${nextFocus.current}"]`)?.focus()
    nextFocus.current = null
  }, [shape])

  const edit = (change: CornerEdit): void => {
    nextFocus.current = change.focusId
    setAnnouncement(change.announcement)
    onChange(change.shape)
  }

  return { handlesRef, announcement, edit }
}

interface FaceDrawingProps extends Pick<FaceDiagramProps, 'face' | 'openings' | 'others'> {
  shape: FaceShape
  ref: RefObject<SVGSVGElement | null>
}

/** The face as a person sees it, in millimeters, with the floor at the bottom. */
function FaceDrawing({ face, openings, others, shape, ref }: FaceDrawingProps): ReactElement {
  const pathOf = (polygons: readonly FacePolygon[]): string =>
    polygons
      .map((polygon) => `M${polygon.map(({ x, y }) => `${x} ${face.heightMm - y}`).join('L')}Z`)
      .join('')
  return (
    <svg
      ref={ref}
      className="face-diagram__drawing"
      viewBox={`0 0 ${face.widthMm} ${face.heightMm}`}
      aria-hidden="true"
    >
      <path className="face-diagram__others" d={pathOf(others)} />
      <path className="face-diagram__shape" d={pathOf([cornersOfShape(shape)])} />
      <path className="face-diagram__openings" d={pathOf(openings.map(cornersOfRectangle))} />
    </svg>
  )
}

interface HandleButtonProps {
  handle: FaceHandle
  face: FaceExtent
  read: (mm: number) => string
  descriptionId: string
  drag: HandleDrag
  onKeyDown: (event: KeyboardEvent, handle: FaceHandle) => void
}

/**
 * The button of one handle, over its place on the drawing. For the edge of a band it is a slider,
 * which reads its value in the units of the project.
 */
function HandleButton(props: HandleButtonProps): ReactElement {
  const { handle, face, read, descriptionId, drag, onKeyDown } = props
  const { id, name, at, slide } = handle
  return (
    <button
      type="button"
      data-handle={id}
      aria-label={name}
      aria-describedby={descriptionId}
      role={slide && 'slider'}
      aria-orientation={slide && (slide.axis === 'y' ? 'vertical' : 'horizontal')}
      aria-valuemin={slide?.minMm}
      aria-valuemax={slide?.maxMm}
      aria-valuenow={slide && at[slide.axis]}
      aria-valuetext={slide && read(at[slide.axis])}
      className="face-diagram__handle"
      style={{
        left: percentage(at.x, face.widthMm),
        bottom: percentage(at.y, face.heightMm),
      }}
      onKeyDown={(event) => onKeyDown(event, handle)}
      onPointerDown={(event) => drag.press(event, handle)}
      onPointerMove={drag.move}
      onPointerUp={drag.release}
      onPointerCancel={drag.cancel}
    />
  )
}

interface DiagramKeysOptions {
  drag: HandleDrag
  edit: (change: CornerEdit) => void
  onChange: (shape: FaceShape) => void
}

/** The keys of a focused handle. While a drag is held no key passes, and Escape ends the drag. */
function useDiagramKeys({ drag, edit, onChange }: DiagramKeysOptions) {
  const step = (handle: FaceHandle, arrow: Point, stepMm: number): void => {
    const delta = { x: arrow.x * stepMm, y: arrow.y * stepMm }
    const place = handle.reach(translatePoint(handle.at, delta))
    if (!isSamePlace(place, handle.at)) onChange(handle.shapeAt(place))
  }

  const answer = (event: KeyboardEvent, handle: FaceHandle): void => {
    const arrow = ARROWS.get(event.key)
    const isRemoval = REMOVAL_KEYS.has(event.key)
    const change = isRemoval ? handle.removed : event.key === 'Enter' && handle.added
    if (!arrow && !change && !isRemoval) return
    claim(event)
    if (arrow) step(handle, arrow, event.shiftKey ? SHIFT_STEP_MM : STEP_MM)
    if (change) edit(change)
  }

  return (event: KeyboardEvent, handle: FaceHandle): void => {
    if (drag.isHeld()) {
      claim(event)
      if (event.key === 'Escape') drag.cancel()
    } else if (!hasForeignModifier(event)) {
      answer(event, handle)
    }
  }
}

/**
 * A small drawing of a wall face that edits one part of a finish region, by pointer and by keyboard.
 * It keeps every key that it answers from the shortcuts of the editor, where Delete would remove the
 * selected wall.
 */
export function FaceDiagram(props: FaceDiagramProps): ReactElement {
  const { face, openings, others, shape, onChange, preferences } = props
  const drawing = useRef<SVGSVGElement>(null)
  const descriptionId = useId()
  const drag = useHandleDrag({ drawing, targets: { face, openings, others }, onChange })
  const { handlesRef, announcement, edit } = useCornerEdits(shape, onChange)
  const answerKey = useDiagramKeys({ drag, edit, onChange })
  const shown = drag.draft ?? shape
  const read = (mm: number): string => formatLength(mm, lengthFormatOptions(preferences))

  return (
    <div className="face-diagram">
      <div
        ref={handlesRef}
        role="application"
        aria-label="Diagram of the wall face"
        className="face-diagram__face"
        style={{ maxWidth: `calc(${LARGEST_HEIGHT} * ${face.widthMm / face.heightMm})` }}
      >
        <ReasonDescription id={descriptionId} reason={KEYS_DESCRIPTION[shape.kind]} />
        <FaceDrawing ref={drawing} {...{ face, openings, others }} shape={shown} />
        {handlesOf(shown, face, read).map((handle) => (
          <HandleButton
            key={handle.id}
            {...{ handle, face, read, descriptionId, drag }}
            onKeyDown={answerKey}
          />
        ))}
      </div>
      <p role="status" className="plan-overlay__live">
        {announcement}
      </p>
    </div>
  )
}

import './face-diagram.css'
import './plan-overlay.css'
import {
  useEffect,
  useId,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from 'react'
import { ReasonDescription } from '../../bridge'
import {
  formatLength,
  lengthFormatOptions,
  translatePoint,
  type Point,
  type UnitPreferences,
} from '../../core'
import {
  isSamePlace,
  type CornerEdit,
  type FaceHandle,
  type FaceSize,
  type SnapTargets,
} from './face-diagram-geometry'
import { hasForeignModifier } from './keyboard-guard'
import { useHandleDrag, type HandleDrag } from './use-handle-drag'

const STEP_MM = 10
const SHIFT_STEP_MM = 100
/** Keeps the drawing of a tall, narrow face from filling the inspector. */
const LARGEST_HEIGHT = '16rem'

const ARROWS: ReadonlyMap<string, Point> = new Map([
  ['ArrowUp', { x: 0, y: 1 }],
  ['ArrowDown', { x: 0, y: -1 }],
  ['ArrowLeft', { x: -1, y: 0 }],
  ['ArrowRight', { x: 1, y: 0 }],
])

const REMOVAL_KEYS: ReadonlySet<string> = new Set(['Delete', 'Backspace'])
/** The keys that act once however long they are held (ADR-0328). An arrow goes on moving. */
const ONE_PRESS_KEYS: ReadonlySet<string> = new Set([...REMOVAL_KEYS, 'Enter', 'Escape'])

const percentage = (part: number, whole: number): string => `${(part / whole) * 100}%`

/** Keeps the key from scrolling the page and from the shortcuts of the editor. */
function claim(event: KeyboardEvent): void {
  event.preventDefault()
  event.stopPropagation()
}

/** Matches the corners of an outline, or the edges of a band. */
const FALLBACK_HANDLES = '[data-handle]:not([data-handle^="edge"])'

/**
 * Keeps the focus on a handle through a change of the shape. When a change from outside, such as an
 * undo, takes away the focused handle, the last corner gets the focus. On the body, the next Delete
 * would remove the selected wall.
 */
function useHandleFocus(shape: unknown) {
  const containerRef = useRef<HTMLDivElement>(null)
  const focusedId = useRef<string | undefined>(undefined)

  useEffect(() => {
    const container = containerRef.current
    if (container === null || focusedId.current === undefined) return
    const focused = container.querySelector<HTMLElement>(`[data-handle="${focusedId.current}"]`)
    const fallback = [...container.querySelectorAll<HTMLElement>(FALLBACK_HANDLES)].at(-1)
    ;(focused ?? fallback)?.focus()
  }, [shape])

  const focusAfterChange = (id: string): void => {
    focusedId.current = id
  }

  const onFocus = (event: FocusEvent<HTMLElement>): void => {
    focusedId.current = event.target.dataset.handle
  }
  const onBlur = (): void => {
    focusedId.current = undefined
  }

  return { faceProps: { ref: containerRef, onFocus, onBlur }, focusAfterChange }
}

/** Changes the corners of the shape, says so, and names the handle to go on from. */
function useCornerEdits<Shape>(
  onChange: (shape: Shape) => void,
  focusAfterChange: (id: string) => void,
) {
  const [announcement, setAnnouncement] = useState('')

  const edit = (change: CornerEdit<Shape>): void => {
    focusAfterChange(change.focusId)
    setAnnouncement(change.announcement)
    onChange(change.shape)
  }

  return { announcement, edit }
}

interface HandleButtonProps<Shape> {
  handle: FaceHandle<Shape>
  face: FaceSize
  read: (mm: number) => string
  descriptionId: string
  drag: HandleDrag
  onKeyDown: (event: KeyboardEvent, handle: FaceHandle<Shape>) => void
}

/**
 * The button of one handle, over its place on the drawing. For the edge of a band it is a slider,
 * which reads its value in the units of the project.
 */
function HandleButton<Shape>(props: HandleButtonProps<Shape>): ReactElement {
  const { handle, face, read, descriptionId, drag, onKeyDown } = props
  const { id, name, at, slide } = handle
  const valueMm = slide && (slide.valueMm ?? at[slide.axis])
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
      aria-valuenow={valueMm}
      aria-valuetext={valueMm === undefined ? undefined : read(valueMm)}
      className="face-diagram__handle"
      style={{
        left: percentage(at.x, face.widthMm),
        bottom: percentage(at.y, face.heightMm),
      }}
      onKeyDown={(event) => onKeyDown(event, handle)}
      onPointerDown={drag.press}
      onPointerMove={drag.move}
      onPointerUp={drag.release}
      onPointerCancel={drag.cancelBy}
      onLostPointerCapture={drag.loseCapture}
    />
  )
}

interface DiagramKeysOptions<Shape> {
  drag: HandleDrag
  edit: (change: CornerEdit<Shape>) => void
  onChange: (shape: Shape) => void
}

/** The keys of a focused handle. While a drag is held no key passes, and Escape ends the drag. */
function useDiagramKeys<Shape>({ drag, edit, onChange }: DiagramKeysOptions<Shape>) {
  const step = (handle: FaceHandle<Shape>, arrow: Point, stepMm: number): void => {
    const delta = { x: arrow.x * stepMm, y: arrow.y * stepMm }
    const place = handle.reach(translatePoint(handle.at, delta))
    if (!isSamePlace(place, handle.at)) onChange(handle.shapeAt(place))
  }

  const answer = (event: KeyboardEvent, handle: FaceHandle<Shape>): void => {
    const arrow = ARROWS.get(event.key)
    const isRemoval = REMOVAL_KEYS.has(event.key)
    const change = isRemoval ? handle.removed : event.key === 'Enter' && handle.added
    if (!arrow && !change && !isRemoval) return
    claim(event)
    if (arrow) step(handle, arrow, event.shiftKey ? SHIFT_STEP_MM : STEP_MM)
    if (change) edit(change)
  }

  return (event: KeyboardEvent, handle: FaceHandle<Shape>): void => {
    if (drag.isHeld()) {
      claim(event)
      if (event.key === 'Escape') drag.cancel()
    } else if (event.repeat && ONE_PRESS_KEYS.has(event.key)) {
      claim(event)
    } else if (!hasForeignModifier(event)) {
      answer(event, handle)
    }
  }
}

interface DiagramDrawingProps {
  ref: RefObject<SVGSVGElement | null>
  face: FaceSize
  children: ReactNode
}

function DiagramDrawing({ ref, face, children }: DiagramDrawingProps): ReactElement {
  return (
    <svg
      ref={ref}
      className="face-diagram__drawing"
      viewBox={`0 0 ${face.widthMm} ${face.heightMm}`}
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

interface HandleDiagramProps<Shape> {
  label: string
  /** What the keys do, for a screen reader. */
  keys: string
  /** The size of the drawing in millimeters, and what a dragged handle snaps to. */
  targets: SnapTargets
  shape: Shape
  /** The handles of a shape in the order in which they take focus. `read` words a length. */
  handlesOf: (shape: Shape, read: (mm: number) => string) => FaceHandle<Shape>[]
  /** What is inside the SVG drawing of a shape. */
  drawingOf: (shape: Shape) => ReactNode
  /** Called once at the end of a drag and once for each key that changes the shape. */
  onChange: (shape: Shape) => void
  preferences: UnitPreferences
}

/**
 * A small drawing with a handle for each place that moves the shape on it, by pointer and by
 * keyboard. It keeps every key that it answers from the shortcuts of the editor, where Delete would
 * remove the selected wall.
 */
export function HandleDiagram<Shape>(props: HandleDiagramProps<Shape>): ReactElement {
  const { label, keys, targets, shape, handlesOf, drawingOf, onChange, preferences } = props
  const { face } = targets
  const drawing = useRef<SVGSVGElement>(null)
  const descriptionId = useId()
  const read = (mm: number): string => formatLength(mm, lengthFormatOptions(preferences))
  const drag = useHandleDrag({ drawing, handles: handlesOf(shape, read), targets, onChange })
  const { faceProps, focusAfterChange } = useHandleFocus(shape)
  const { announcement, edit } = useCornerEdits(onChange, focusAfterChange)
  const answerKey = useDiagramKeys({ drag, edit, onChange })
  const shown = drag.draft ?? shape

  return (
    <div className="face-diagram">
      <div
        {...faceProps}
        role="application"
        aria-label={label}
        className="face-diagram__face"
        style={{ maxWidth: `calc(${LARGEST_HEIGHT} * ${face.widthMm / face.heightMm})` }}
      >
        <ReasonDescription id={descriptionId} reason={keys} />
        <DiagramDrawing ref={drawing} face={face}>
          {drawingOf(shown)}
        </DiagramDrawing>
        {handlesOf(shown, read).map((handle) => (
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

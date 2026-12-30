// The diagram of a face on an invented wall 4000 mm wide and 2400 mm high, with the handles and the
// pointer of its tests. jsdom has no layout, so `stubDrawingBox` gives every element the box of the
// face at 10 mm to a pixel: the view box of the drawing is the face, and its box on screen is too.
// A handle, which is placed by `left` and `bottom` in percent, has its own box of 24 px there.

import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createElement, useEffect, useState } from 'react'
import { vi } from 'vitest'
import { DEFAULT_METRIC_PREFERENCES, type Point } from '../../core'
import { FaceDiagram, type FaceDiagramProps } from './face-diagram'

export type Shape = FaceDiagramProps['shape']

export const FACE = { widthMm: 4000, heightMm: 2400 }

export function bandShape(changes: Partial<Extract<Shape, { kind: 'band' }>> = {}): Shape {
  return { kind: 'band', bottomMm: 900, topMm: 2100, fromMm: 400, toMm: 3000, ...changes }
}

export const outlineShape = (...corners: readonly Point[]): Shape => ({ kind: 'outline', corners })

export const FIRST = { x: 400, y: 300 }
export const SECOND = { x: 1200, y: 900 }
export const THIRD = { x: 800, y: 1800 }
export const FOURTH = { x: 400, y: 1500 }
export const THREE_CORNERS = outlineShape(FIRST, SECOND, THIRD)
export const FOUR_CORNERS = outlineShape(FIRST, SECOND, THIRD, FOURTH)

type DiagramProps = Omit<FaceDiagramProps, 'shape' | 'onChange'>

interface Outside {
  change?: (shape: Shape) => void
}

interface HeldProps extends DiagramProps {
  initial: Shape
  onChange: (shape: Shape) => void
  outside: Outside
}

/** Holds the shape as the fields around the diagram do, so it follows each change. */
function HeldDiagram({ initial, onChange, outside, ...props }: HeldProps) {
  const [shape, setShape] = useState(initial)
  useEffect(() => {
    outside.change = setShape
  }, [outside])
  const change = (next: Shape): void => {
    onChange(next)
    setShape(next)
  }
  return createElement(FaceDiagram, { ...props, shape, onChange: change })
}

export function mountDiagram(initial: Shape, changes: Partial<DiagramProps> = {}) {
  const onChange = vi.fn<(shape: Shape) => void>()
  const props: DiagramProps = {
    face: FACE,
    openings: [],
    others: [],
    preferences: DEFAULT_METRIC_PREFERENCES,
    ...changes,
  }
  const outside: Outside = {}
  render(createElement(HeldDiagram, { ...props, initial, onChange, outside }))
  /** Gives the diagram another shape, as an undo does, without a change of its own. */
  const changeFromOutside = (shape: Shape): void => act(() => outside.change?.(shape))
  return { user: userEvent.setup(), onChange, changeFromOutside }
}

export type Diagram = ReturnType<typeof mountDiagram>

export const cornerHandle = (number: number): HTMLElement =>
  screen.getByRole('button', { name: new RegExp(`^Corner ${number} of \\d+,`) })

export const bandEdge = (name: 'bottom' | 'top' | 'left' | 'right'): HTMLElement =>
  screen.getByRole('slider', { name: new RegExp(`${name} edge`, 'i') })

export const focus = (handle: HTMLElement): void => act(() => handle.focus())

/** Types `keys` with the focus on a handle. */
export async function pressOnHandle({ user }: Diagram, handle: HTMLElement, keys: string) {
  focus(handle)
  await user.keyboard(keys)
}

/** The handle in the middle of the edge that starts at a corner, which Tab reaches after it. */
export async function edgeAfterCorner({ user }: Diagram, number: number): Promise<HTMLElement> {
  focus(cornerHandle(number))
  await user.tab()
  return document.activeElement as HTMLElement
}

const MM_PER_PX = 10

const CAPTURE_METHODS = {
  setPointerCapture: (): void => {},
  releasePointerCapture: (): void => {},
  hasPointerCapture: (): boolean => true,
}

const HANDLE_PX = 24
const PERCENT = 100

function boxOf(element: Element): DOMRect {
  const face = new DOMRect(0, 0, FACE.widthMm / MM_PER_PX, FACE.heightMm / MM_PER_PX)
  const { left, bottom } = (element as HTMLElement).style
  if (!left.endsWith('%') || !bottom.endsWith('%')) return face
  const x = (parseFloat(left) / PERCENT) * face.width
  const y = (1 - parseFloat(bottom) / PERCENT) * face.height
  return new DOMRect(x - HANDLE_PX / 2, y - HANDLE_PX / 2, HANDLE_PX, HANDLE_PX)
}

export function stubDrawingBox(): void {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    return boxOf(this)
  })
  Object.assign(Element.prototype, CAPTURE_METHODS)
}

export function restoreDrawingBox(): void {
  vi.restoreAllMocks()
  Object.keys(CAPTURE_METHODS).forEach((name) => Reflect.deleteProperty(Element.prototype, name))
}

/** The pointer of an event, its button and, while that is held, the bit of it in `buttons`. */
interface Press {
  button: number
  buttons: number
  pointerId: number
}

const PRIMARY: Press = { button: 0, buttons: 1, pointerId: 1 }
export const SECONDARY: Press = { button: 2, buttons: 2, pointerId: 1 }
export const SECOND_FINGER: Press = { button: 0, buttons: 1, pointerId: 2 }
/** The first pointer as it moves with no button down. */
export const HOVER: Press = { button: 0, buttons: 0, pointerId: 1 }

/** A pointer event at a place on the face, in face millimeters. */
function send(type: string, handle: HTMLElement, { x, y, ...press }: Point & Press): void {
  const init = {
    bubbles: true,
    cancelable: true,
    clientX: x / MM_PER_PX,
    clientY: (FACE.heightMm - y) / MM_PER_PX,
    button: press.button,
    buttons: type === 'pointerup' ? 0 : press.buttons,
  }
  const event = new MouseEvent(type, init)
  Object.defineProperty(event, 'pointerId', { value: press.pointerId })
  Object.defineProperty(event, 'isPrimary', { value: press.pointerId === PRIMARY.pointerId })
  fireEvent(handle, event)
}

export const pointer = {
  down: (handle: HTMLElement, at: Point, press = PRIMARY): void =>
    send('pointerdown', handle, { ...at, ...press }),
  move: (handle: HTMLElement, at: Point, press = PRIMARY): void =>
    send('pointermove', handle, { ...at, ...press }),
  up: (handle: HTMLElement, at: Point, press = PRIMARY): void =>
    send('pointerup', handle, { ...at, ...press }),
  /** The system takes the pointer away. */
  cancel: (handle: HTMLElement, press = PRIMARY): void =>
    send('pointercancel', handle, { x: 0, y: 0, ...press }),
  loseCapture: (handle: HTMLElement, press = PRIMARY): void =>
    send('lostpointercapture', handle, { x: 0, y: 0, ...press }),
}

/** A press on a handle at its place, a move to each of the places, and the release at the last. */
export function drag(handle: HTMLElement, from: Point, ...places: readonly Point[]): void {
  pointer.down(handle, from)
  places.forEach((place) => pointer.move(handle, place))
  pointer.up(handle, places.at(-1) ?? from)
}

const THOUSANDTHS = 1000

const thousandth = (value: number): number => Math.round(value * THOUSANDTHS) / THOUSANDTHS + 0

/** The shape of the only change, without the noise of a trip through pixels. */
export function onlyChange({ onChange }: Diagram): Shape {
  const [change, ...more] = onChange.mock.calls.map(([shape]) => shape)
  if (change === undefined || more.length > 0) {
    throw new Error(`expected one change, got ${onChange.mock.calls.length}`)
  }
  return JSON.parse(
    JSON.stringify(change, (_, value) => (typeof value === 'number' ? thousandth(value) : value)),
  ) as Shape
}

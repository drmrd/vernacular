// The diagram of a face on an invented wall 4000 mm wide and 2400 mm high, with the handles and the
// pointer of its tests. jsdom has no layout, so `stubDrawingBox` gives every element the box of the
// face at 10 mm to a pixel: the view box of the drawing is the face, and its box on screen is too.

import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createElement, useState } from 'react'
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

interface HeldProps extends DiagramProps {
  initial: Shape
  onChange: (shape: Shape) => void
}

/** Holds the shape as the fields around the diagram do, so it follows each change. */
function HeldDiagram({ initial, onChange, ...props }: HeldProps) {
  const [shape, setShape] = useState(initial)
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
  render(createElement(HeldDiagram, { ...props, initial, onChange }))
  return { user: userEvent.setup(), onChange }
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

export function stubDrawingBox(): void {
  const box = new DOMRect(0, 0, FACE.widthMm / MM_PER_PX, FACE.heightMm / MM_PER_PX)
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(box)
  Object.assign(Element.prototype, CAPTURE_METHODS)
}

export function restoreDrawingBox(): void {
  vi.restoreAllMocks()
  Object.keys(CAPTURE_METHODS).forEach((name) => Reflect.deleteProperty(Element.prototype, name))
}

/** The button of an event and, for one that is still held, its bit of `buttons`. */
interface Press {
  button: number
  buttons: number
}

const PRIMARY: Press = { button: 0, buttons: 1 }
export const SECONDARY: Press = { button: 2, buttons: 2 }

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
  fireEvent(handle, new MouseEvent(type, init))
}

export const pointer = {
  down: (handle: HTMLElement, at: Point, press = PRIMARY): void =>
    send('pointerdown', handle, { ...at, ...press }),
  move: (handle: HTMLElement, at: Point, press = PRIMARY): void =>
    send('pointermove', handle, { ...at, ...press }),
  up: (handle: HTMLElement, at: Point, press = PRIMARY): void =>
    send('pointerup', handle, { ...at, ...press }),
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

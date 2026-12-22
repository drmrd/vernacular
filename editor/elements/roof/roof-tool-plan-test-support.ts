import { act, fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createElement, useContext } from 'react'
import { vi } from 'vitest'
import {
  useSceneSessionStore,
  type ActiveFloorStore,
  type SceneSessionStore,
} from '../../../bridge'
import type { Point, Roof } from '../../../core'
import { ActiveToolContext, type ActiveToolValue } from '../../tools/active-tool-context'
import { CANDIDATE_STEP_MM } from '../../plan/keyboard-candidate'
import { wasKeystrokeClaimed } from '../../plan/keyboard-guard'
import { DEFAULT_SNAP_PREFERENCES } from '../../plan/snap-preferences'
import { useSnapPreferencesStore } from '../../plan/snap-preferences-context'
import type { SnapPreferencesStore } from '../../plan/snap-preferences-store'
import { screenToWorld, worldToScreen, type Viewport } from '../../plan/viewport'
import { useViewport, type ViewportValue } from '../../plan/viewport-context'
import { useViewMode, type ViewControls } from '../../viewport/view-mode'

const PLAN_SCALE = 0.08
const PLAN_OFFSET_PX = { x: 300, y: 400 }
const PRIMARY_BUTTON = 0

/** What the tests read from inside the shell: the viewport, the snap preferences, and the 3D session and view mode. */
export interface Probed {
  viewport?: ViewportValue
  snap?: SnapPreferencesStore
  scene?: SceneSessionStore
  view?: ViewControls
  /** The active tool, when the plan sits in an active tool provider. */
  tools?: ActiveToolValue
}

/**
 * A component of the tests, built with `createElement` in a `.ts` file so that this support module
 * exports no component of the application. It reports the shell's viewport and snap preferences.
 */
export function PlanProbe({ report }: { report: (probed: Probed) => void }): null {
  report({
    viewport: useViewport(),
    snap: useSnapPreferencesStore(),
    scene: useSceneSessionStore(),
    view: useViewMode(),
    ...optionalTools(useContext(ActiveToolContext)),
  })
  return null
}

function optionalTools(tools: ActiveToolValue | null): Pick<Probed, 'tools'> {
  return tools === null ? {} : { tools }
}

export function planProbeElement(probed: Probed) {
  return createElement(PlanProbe, { report: (value) => Object.assign(probed, value) })
}

const stubbedCanvases = new WeakSet<HTMLCanvasElement>()

/** The plan canvas, set up to take pointer events at known plan points. */
export function canvasOfPlan(): HTMLCanvasElement {
  const canvas = screen.getByLabelText('Floor plan') as HTMLCanvasElement
  if (!stubbedCanvases.has(canvas)) {
    stubbedCanvases.add(canvas)
    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(0, 0, canvas.width, canvas.height),
    )
    canvas.setPointerCapture = () => {}
    canvas.releasePointerCapture = () => {}
    Object.defineProperty(canvas, 'hasPointerCapture', { value: () => false })
  }
  return canvas
}

/** The points to whole millimeters, ordered west to east and south to north. */
export function inMillimeters(points: readonly Point[]): Point[] {
  return points
    .map(({ x, y }) => ({ x: Math.round(x), y: Math.round(y) }))
    .sort((a, b) => a.x - b.x || a.y - b.y)
}

/** The corners of a roof in whole millimeters, ordered west to east and south to north. */
export function roofCorners(roof: Roof): Point[] {
  return inMillimeters(roof.outline.map((edge) => edge.start))
}

/** The corners of the plan-axis rectangle with `first` and `second` opposite. */
export function axisRectangle(first: Point, second: Point): Point[] {
  return inMillimeters([first, { x: first.x, y: second.y }, second, { x: second.x, y: first.y }])
}

export interface PressOptions {
  /** The button of the press; the primary button when absent. */
  readonly button?: number
  /** Whether Alt (Option on a Mac) is held on the press; it is not when absent. */
  readonly altKey?: boolean
  /** The pointer of a press kept down by `heldPointer`, such as one finger of several; the mouse when absent. */
  readonly pointerId?: number
  /** Whether the pointer is the primary one of its kind; true when absent, as for a mouse or a lone finger. */
  readonly isPrimary?: boolean
}

/** Presses Escape on the window and waits until the keystroke is settled; says if a tool claimed it. */
export async function pressEscape(): Promise<{ readonly claimed: boolean }> {
  const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
  await act(async () => {
    window.dispatchEvent(event)
    await new Promise((resolve) => setTimeout(resolve))
  })
  return { claimed: wasKeystrokeClaimed(event) }
}

export interface KeyPressInit {
  readonly shiftKey?: boolean
  /** True for a key held down, as the second and later keydown of one press. */
  readonly repeat?: boolean
}

/** Dispatches `times` keydown events for `key` on the window, each settled before the next. */
export async function press(key: string, times = 1, init: KeyPressInit = {}): Promise<void> {
  for (let count = 0; count < times; count += 1) {
    await act(async () => {
      window.dispatchEvent(
        new KeyboardEvent('keydown', { key, ...init, bubbles: true, cancelable: true }),
      )
    })
  }
}

/** Arrow keys that move the candidate by `dx` and `dy` millimeters, whole steps each. */
export async function nudgeCandidateBy(dx: number, dy: number): Promise<void> {
  await press(dx < 0 ? 'ArrowLeft' : 'ArrowRight', Math.abs(dx) / CANDIDATE_STEP_MM)
  await press(dy < 0 ? 'ArrowDown' : 'ArrowUp', Math.abs(dy) / CANDIDATE_STEP_MM)
}

/** What the live region says once the invented story's first wall is the selected one. */
export const WALL_SELECTED = 'Selected Wall 1, 8.00 m'

/** Focuses the first wall's option in the selection list and presses Enter, which selects it. */
export async function pressEnterOnTheWallProxy(): Promise<void> {
  screen.getByRole('option', { name: /^Wall 1/ }).focus()
  await userEvent.keyboard('{Enter}')
}

/** Whether the tool chip of that name is the chosen one. */
export function toolIsChecked(name: string): boolean {
  return screen.getByRole('radio', { name }).getAttribute('aria-checked') === 'true'
}

interface Held {
  readonly button: number
  readonly buttons: number
  readonly altKey?: boolean
  readonly pointerId?: number | undefined
  readonly isPrimary?: boolean | undefined
}

const MOVE: Held = { button: PRIMARY_BUTTON, buttons: 0 }
const DOWN: Held = { button: PRIMARY_BUTTON, buttons: 1 }

/** What is held at the pointer-down and the pointer-up of a press. */
function heldDuring({ button = PRIMARY_BUTTON, altKey = false }: PressOptions): {
  readonly down: Held
  readonly up: Held
} {
  return { down: { button, buttons: 1, altKey }, up: { button, buttons: 0, altKey } }
}

/** The sentence in the plan's live region. */
export function liveRegionText(): string {
  return document.querySelector('.plan-overlay__live')?.textContent ?? ''
}

/** Where the candidate marker shows in whole plan millimeters, or `null` when it is not shown. */
function shownCandidate(viewport: Viewport): Point | null {
  const marker = screen.queryByTestId('plan-authoring-candidate')
  if (marker === null) return null
  const world = screenToWorld(
    { x: Number.parseFloat(marker.style.left), y: Number.parseFloat(marker.style.top) },
    viewport,
  )
  // Adding 0 turns a rounded -0 into 0, which `toEqual` tells apart.
  return { x: Math.round(world.x) + 0, y: Math.round(world.y) + 0 }
}

/** The corners of the outline in progress in plan millimeters, or `null` when none is shown. */
function shownOutline(viewport: Viewport): Point[] | null {
  const polygon = screen.queryByTestId('plan-tool-outline')
  if (polygon === null) return null
  const numbers = (polygon.getAttribute('points') ?? '')
    .trim()
    .split(/[\s,]+/)
    .map(Number)
  return Array.from({ length: numbers.length / 2 }, (_, index) =>
    screenToWorld({ x: numbers[2 * index]!, y: numbers[2 * index + 1]! }, viewport),
  )
}

/** The client position that a pointer event needs to land on a plan point, under a viewport. */
function clientPosition(point: Point, viewport: Viewport): { clientX: number; clientY: number } {
  const at = worldToScreen(point, viewport)
  return { clientX: at.x, clientY: at.y }
}

/** The viewport the plan shows now. */
function liveViewport(probed: Probed): Viewport {
  if (probed.viewport === undefined) throw new Error('expected a viewport for the plan')
  return probed.viewport.viewport
}

/** The active tool of the plan, which only a plan in an active tool provider has. */
function activeTools(probed: Probed): ActiveToolValue {
  if (probed.tools === undefined) throw new Error('changeTool needs an ActiveToolProvider')
  return probed.tools
}

/**
 * Pointer input on the plan canvas, mapped through a fixed viewport so a pointer event lands on a
 * known plan point. jsdom has no layout, so the canvas gets a bounding box the size of its pixels.
 */
export function planPointer(probed: Probed, activeFloor: ActiveFloorStore) {
  act(() => probed.viewport?.setViewport({ scale: PLAN_SCALE, offset: PLAN_OFFSET_PX }))
  const viewport = (): Viewport => liveViewport(probed)
  const send = (type: string, point: Point, held: Held): void => {
    const at = worldToScreen(point, viewport())
    const init = { bubbles: true, clientX: at.x, clientY: at.y, ...held }
    fireEvent(canvasOfPlan(), new MouseEvent(type, init))
  }
  const moveTo = (point: Point): void => send('pointermove', point, MOVE)
  const tapAt = (point: Point, options: PressOptions = {}): void => {
    const { down, up } = heldDuring(options)
    send('pointerdown', point, down)
    send('pointerup', point, up)
  }
  return {
    moveTo,
    /** A pointer move to `point`, then a press and release there. */
    pressAt(point: Point, options: PressOptions = {}): void {
      moveTo(point)
      tapAt(point, options)
    },
    /** A press and release at `point` with no pointer move before it, as a touch tap arrives. */
    tapAt,
    /** A press at `from`, a move, and a release at `to`, with the primary button held. */
    dragFromTo(from: Point, to: Point): void {
      moveTo(from)
      send('pointerdown', from, DOWN)
      send('pointermove', to, DOWN)
      send('pointerup', to, MOVE)
    },
    clientOf: (point: Point) => clientPosition(point, viewport()),
    holdSpace: () => fireEvent.keyDown(window, { key: ' ', code: 'Space' }),
    releaseSpace: () => fireEvent.keyUp(window, { key: ' ', code: 'Space' }),
    changeActiveFloor: (floorId: string) => act(() => activeFloor.setActiveFloorId(floorId)),
    /** Makes the tool of that id the active one, which puts the tool in use away. */
    changeTool: (toolId: string) => act(() => activeTools(probed).setTool(toolId)),
    turnSnappingOff: () => act(() => probed.snap?.setEnabled(false)),
    /** Zooms the plan to `scale` pixels per millimeter, which sets the catch radius in millimeters. */
    zoomTo: (scale: number) =>
      act(() => probed.viewport?.setViewport({ scale, offset: PLAN_OFFSET_PX })),
    /** The catch radius of the default snap preferences, in plan millimeters at the live zoom. */
    snapRadiusMm: () => DEFAULT_SNAP_PREFERENCES.pixelRadius / viewport().scale,
    outlineCorners: () => shownOutline(viewport()),
    candidate: () => shownCandidate(viewport()),
  }
}

/** The `buttons` bit that a held button sets: primary 1, middle 4, secondary 2. */
function heldMask(button: number): number {
  const PRIMARY_BIT = 1
  const MIDDLE_BIT = 4
  const SECONDARY_BIT = 2
  if (button === PRIMARY_BUTTON) return PRIMARY_BIT
  return button === 1 ? MIDDLE_BIT : SECONDARY_BIT
}

/** Sends one pointer event on the plan canvas, from the pointer and the buttons that `held` names. */
function heldSender(probed: Probed) {
  return (type: string, point: Point, held: Held): void => {
    const { button, buttons, pointerId, isPrimary = true } = held
    const at = worldToScreen(point, liveViewport(probed))
    const init = { bubbles: true, clientX: at.x, clientY: at.y, button, buttons }
    const event = new MouseEvent(type, init)
    if (pointerId !== undefined) Object.defineProperty(event, 'pointerId', { value: pointerId })
    Object.defineProperty(event, 'isPrimary', { value: isPrimary })
    fireEvent(canvasOfPlan(), event)
  }
}

/** The pointer and button of `options`, with its button held down or, when `down` is false, let go. */
function heldBy(
  { button = PRIMARY_BUTTON, pointerId, isPrimary }: PressOptions,
  down = true,
): Held {
  return { button, buttons: down ? heldMask(button) : 0, pointerId, isPrimary }
}

/**
 * Pointer input that keeps a press down across several events, for a drag the test steers move by
 * move. The plan must already have the fixed viewport that `planPointer` sets.
 */
export function heldPointer(probed: Probed) {
  const send = heldSender(probed)
  return {
    /** A move to `point`, then a press there that stays down: the start of a drag. */
    pressDown(point: Point, options: PressOptions = {}): void {
      const { pointerId, isPrimary } = options
      send('pointermove', point, { ...MOVE, pointerId, isPrimary })
      send('pointerdown', point, heldBy(options))
    },
    /** A press at `point` that stays down with no move before it, as a finger arrives. */
    touchDown(point: Point, options: PressOptions = {}): void {
      send('pointerdown', point, heldBy(options))
    },
    /** A move to `point` while the button of the press is still held. */
    dragTo(point: Point, options: PressOptions = {}): void {
      send('pointermove', point, heldBy(options))
    },
    /** The release of a press that stayed down. */
    release(point: Point, options: PressOptions = {}): void {
      send('pointerup', point, heldBy(options, false))
    },
    /** The system takes the pointer away, as it does when a palm rests on a touch screen. */
    cancelAt(point: Point): void {
      send('pointercancel', point, MOVE)
    },
  }
}

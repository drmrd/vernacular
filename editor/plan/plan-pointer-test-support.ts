import { act, fireEvent, screen } from '@testing-library/react'
import { createElement, useContext } from 'react'
import { vi } from 'vitest'
import {
  SurfaceSelectionContext,
  useScenePlacementStore,
  useSceneSessionStore,
  type ActiveFloorStore,
  type ScenePlacementStore,
  type SceneSessionStore,
  type SurfaceSelectionStore,
} from '../../bridge'
import type { Point } from '../../core'
import { ActiveToolContext, type ActiveToolValue } from '../tools/active-tool-context'
import { useViewMode, type ViewControls } from '../viewport/view-mode'
import { DEFAULT_SNAP_PREFERENCES } from './snap-preferences'
import { useSnapPreferencesStore } from './snap-preferences-context'
import type { SnapPreferencesStore } from './snap-preferences-store'
import { surfaceActivator } from './surface-activation-test-support'
import { screenToWorld, worldToScreen, type Viewport } from './viewport'
import { useViewport, type ViewportValue } from './viewport-context'

const PLAN_SCALE = 0.08
const PLAN_OFFSET_PX = { x: 300, y: 400 }
const PRIMARY_BUTTON = 0

/** What the tests read from inside the shell: the viewport, the snap preferences, the 3D session and placement store, and the view mode. */
export interface Probed {
  viewport?: ViewportValue
  snap?: SnapPreferencesStore
  scene?: SceneSessionStore
  scenePlacement?: ScenePlacementStore | null
  view?: ViewControls
  /** The active tool, when the plan sits in an active tool provider. */
  tools?: ActiveToolValue
  /** The surface selection, when the plan sits in a surface selection provider. */
  surfaces?: SurfaceSelectionStore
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
    scenePlacement: useScenePlacementStore(),
    view: useViewMode(),
    ...optionalTools(useContext(ActiveToolContext)),
    ...optionalSurfaces(useContext(SurfaceSelectionContext)),
  })
  return null
}

function optionalTools(tools: ActiveToolValue | null): Pick<Probed, 'tools'> {
  return tools === null ? {} : { tools }
}

function optionalSurfaces(surfaces: SurfaceSelectionStore | null): Pick<Probed, 'surfaces'> {
  return surfaces === null ? {} : { surfaces }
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

export interface PressOptions {
  /** The button of the press; the primary button when absent. */
  readonly button?: number
  /** Whether Alt (Option on a Mac) is held on the press; it is not when absent. */
  readonly altKey?: boolean
  /** Whether Control is held on an event of `heldPointer`; it is not when absent. */
  readonly ctrlKey?: boolean
  /** Whether Shift is held on the events of the press that these options go to; not when absent. */
  readonly shiftKey?: boolean
  /** The pointer of a press kept down by `heldPointer`, such as one finger of several; the mouse when absent. */
  readonly pointerId?: number
  /** Whether the pointer is the primary one of its kind; true when absent, as for a mouse or a lone finger. */
  readonly isPrimary?: boolean
}

interface Held {
  readonly button: number
  readonly buttons: number
  readonly altKey?: boolean
  readonly ctrlKey?: boolean
  readonly shiftKey?: boolean
  readonly pointerId?: number | undefined
  readonly isPrimary?: boolean | undefined
}

const MOVE: Held = { button: PRIMARY_BUTTON, buttons: 0 }
const DOWN: Held = { button: PRIMARY_BUTTON, buttons: 1 }

/** What is held at the pointer-down and the pointer-up of a press. */
function heldDuring({ button = PRIMARY_BUTTON, altKey = false, shiftKey = false }: PressOptions): {
  readonly down: Held
  readonly up: Held
} {
  const keys = { altKey, shiftKey }
  return { down: { button, buttons: 1, ...keys }, up: { button, buttons: 0, ...keys } }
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

const spaceKey = {
  /** Space goes down on `target`, the focused element; false when the keystroke was claimed. */
  holdSpace: (target: Element | Window = window) =>
    fireEvent.keyDown(target, { key: ' ', code: 'Space' }),
  /** Space comes up on `target`; false when the keystroke was claimed. */
  releaseSpace: (target: Element | Window = window) =>
    fireEvent.keyUp(target, { key: ' ', code: 'Space' }),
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
    ...spaceKey,
    changeActiveFloor: (floorId: string) => act(() => activeFloor.setActiveFloorId(floorId)),
    /** Makes the tool of that id the active one, which puts the tool in use away. */
    changeTool: (toolId: string) => act(() => activeTools(probed).setTool(toolId)),
    activateSurface: surfaceActivator(probed),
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

/** The `buttons` bit that each `button` sets: primary, middle, secondary, then the side buttons. */
export function heldMask(button: number): number {
  const PRIMARY_BIT = 1
  const MIDDLE_BIT = 4
  const SECONDARY_BIT = 2
  const BACK_BIT = 8
  const FORWARD_BIT = 16
  const bits = [PRIMARY_BIT, MIDDLE_BIT, SECONDARY_BIT, BACK_BIT, FORWARD_BIT]
  return bits[button]!
}

/** Sends one pointer event on the plan canvas, from the pointer and the buttons that `held` names. */
function heldSender(probed: Probed) {
  return (type: string, point: Point, held: Held): void => {
    const { button, buttons, pointerId, isPrimary = true } = held
    const { ctrlKey = false, shiftKey = false } = held
    const at = worldToScreen(point, liveViewport(probed))
    const init = { bubbles: true, clientX: at.x, clientY: at.y, button, buttons, ctrlKey, shiftKey }
    const event = new MouseEvent(type, init)
    if (pointerId !== undefined) Object.defineProperty(event, 'pointerId', { value: pointerId })
    Object.defineProperty(event, 'isPrimary', { value: isPrimary })
    fireEvent(canvasOfPlan(), event)
  }
}

/** The pointer and button of `options`, with its button held down or, when `down` is false, let go. */
function heldBy(
  { button = PRIMARY_BUTTON, ctrlKey = false, shiftKey = false, ...pointer }: PressOptions,
  down = true,
): Held {
  const { pointerId, isPrimary } = pointer
  return { button, buttons: down ? heldMask(button) : 0, ctrlKey, shiftKey, pointerId, isPrimary }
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

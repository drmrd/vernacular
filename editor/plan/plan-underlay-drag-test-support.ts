import { createElement } from 'react'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { expect, vi } from 'vitest'
import {
  AssetCacheProvider,
  createActiveFloorStore,
  type ActiveFloorStore,
  type AssetCache,
  type EditorSession,
} from '../../bridge'
import { createEmptyProject, createFloor, createUnderlay, type Point } from '../../core'
import { createEditorSession } from '../../session/testing'
import type { ActiveToolValue, ToolId } from '../tools/active-tool-context'
import { recordingContext } from './draw-plan-test-fixtures'
import { PlanHarness } from './plan-view-wall-harness-test-support'
import { recordSentCommands } from './sent-commands-test-support'
import type { ViewportValue } from './viewport-context'

const FLOOR = 'ground'
/** A second floor, with no underlay, that a test can make the active one. */
export const UPPER = 'upper'
const UNDERLAY_PIXELS = 400
const PLAN_OFFSET = 200
const INSIDE_PX = 100
const CANVAS_WIDTH = 800
const CANVAS_HEIGHT = 600

export interface Who {
  readonly pointerType: string
  readonly pointerId: number
  readonly held: boolean
  readonly button?: number
}

export const MOUSE: Who = { pointerType: 'mouse', pointerId: 1, held: true }

function projectWithUnderlay() {
  const project = createEmptyProject({
    name: 'House',
    period: 'modern',
    units: 'metric',
    appVersion: '0.0.0',
  })
  const underlay = createUnderlay({
    image: { scope: 'project', contentHash: 'sha256-plan' },
    width: UNDERLAY_PIXELS,
    height: UNDERLAY_PIXELS,
  })
  project.floors = [
    { ...createFloor('Ground', { id: FLOOR }), underlays: [underlay] },
    createFloor('Upper', { id: UPPER, elevation: 2700 }),
  ]
  return project
}

// Every saved underlay decodes to a bitmap of the underlay's own size.
function decodingAssets(): AssetCache {
  vi.stubGlobal('createImageBitmap', () =>
    Promise.resolve({ width: UNDERLAY_PIXELS, height: UNDERLAY_PIXELS }),
  )
  return {
    has: () => Promise.resolve(true),
    get: () => Promise.resolve(new Uint8Array([1])),
    put: () => Promise.resolve(),
  }
}

function stubCanvas(canvas: HTMLElement): void {
  vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT),
  )
  Object.defineProperty(canvas, 'hasPointerCapture', { value: () => false })
  Object.defineProperty(canvas, 'setPointerCapture', { value: () => undefined })
  Object.defineProperty(canvas, 'releasePointerCapture', { value: () => undefined })
}

function pointerEventAt(type: string, at: Point, who: Who): MouseEvent {
  const event = new MouseEvent(type, {
    bubbles: true,
    clientX: PLAN_OFFSET + INSIDE_PX + at.x,
    clientY: PLAN_OFFSET + INSIDE_PX + at.y,
    button: who.button ?? 0,
    buttons: who.held ? 1 : 0,
  })
  Object.defineProperty(event, 'pointerType', { value: who.pointerType })
  Object.defineProperty(event, 'pointerId', { value: who.pointerId })
  return event
}

interface Reported {
  view?: ViewportValue
  tools?: ActiveToolValue
}

// Renders the plan over the session, noting the viewport and the tool values that it reports.
function renderPlan(session: EditorSession, activeFloor: ActiveFloorStore): Reported {
  const reported: Reported = {}
  render(
    createElement(AssetCacheProvider, {
      assets: decodingAssets(),
      children: createElement(PlanHarness, {
        session,
        activeFloor,
        report: (value: ViewportValue) => (reported.view = value),
        reportTool: (value: ActiveToolValue) => (reported.tools = value),
      }),
    }),
  )
  return reported
}

/**
 * The plan under the Select tool over a floor holding one underlay of 400 px at 1 mm to the
 * pixel, selected by a click, at a fixed zoom of 1 so that one screen pixel is one millimeter.
 * Points are screen pixels away from a spot 100 px inside the underlay.
 */
export async function mountUnderlayPlan() {
  const recorder = recordingContext()
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(recorder.ctx as never)
  const session = createEditorSession(projectWithUnderlay())
  const activeFloor = createActiveFloorStore(FLOOR)
  const reported = renderPlan(session, activeFloor)
  act(() => reported.view?.setViewport({ scale: 1, offset: { x: PLAN_OFFSET, y: PLAN_OFFSET } }))
  act(() => reported.tools?.setTool('select'))
  await waitFor(() => expect(recorder.images.length).toBeGreaterThan(0))
  const canvas = screen.getByLabelText('Floor plan')
  stubCanvas(canvas)
  const fire = (type: string, at: Point, who: Who = MOUSE) =>
    fireEvent(canvas, pointerEventAt(type, at, who))
  fire('pointerdown', ORIGIN)
  fire('pointerup', ORIGIN, { ...MOUSE, held: false })
  const sent = recordSentCommands(session)
  return {
    fire,
    /** The browser ends the press of a pointer (default: the mouse) with a cancel or a lost capture. */
    interrupt: (type: 'pointercancel' | 'lostpointercapture', who: Who = MOUSE) =>
      fire(type, ORIGIN, who),
    canvas,
    dispatchedTypes: sent.types,
    session,
    /** Puts another tool in hand, as a click on the toolbar does. */
    changeTool: (tool: ToolId) => act(() => reported.tools?.setTool(tool)),
    /** Makes the floor of that id the active one, as a click on the floor switcher does. */
    changeActiveFloor: (floorId: string) => act(() => activeFloor.setActiveFloorId(floorId)),
    offset: () => session.getProject().floors[0]?.underlays[0]?.placement.offset,
    paintedDx: () => recorder.images.at(-1)?.dx,
  }
}

export const ORIGIN: Point = { x: 0, y: 0 }
/** The x on screen of the underlay's left edge before any drag. */
export const UNDERLAY_LEFT_PX = PLAN_OFFSET

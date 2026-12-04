import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { AssetCacheProvider, createActiveFloorStore, type AssetCache } from '../../bridge'
import { createEmptyProject, createFloor, createUnderlay } from '../../core'
import { createEditorSession } from '../../session/testing'
import type { ActiveToolValue } from '../tools/active-tool-context'
import { recordingContext } from './draw-plan-test-fixtures'
import { PlanHarness } from './plan-view-wall-harness-test-support'
import type { ViewportValue } from './viewport-context'

const FLOOR = 'ground'
const UNDERLAY_PIXELS = 400
const PLAN_OFFSET = 200
const UNDERLAY_INTERIOR_PX = 100
const DRAG_DISTANCE_PX = 60
const CANVAS_WIDTH = 800
const CANVAS_HEIGHT = 600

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
  project.floors = [{ ...createFloor('Ground', { id: FLOOR }), underlays: [underlay] }]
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

function stubCanvasBounds(canvas: HTMLElement): void {
  vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT),
  )
  Object.defineProperty(canvas, 'hasPointerCapture', { value: () => false })
  Object.defineProperty(canvas, 'setPointerCapture', { value: () => undefined })
  Object.defineProperty(canvas, 'releasePointerCapture', { value: () => undefined })
}

async function mountPlanWithUnderlay() {
  const recorder = recordingContext()
  // The recorder stands in for the 2D context jsdom lacks; getContext's overloads need the cast.
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(recorder.ctx as never)
  let view: ViewportValue | undefined
  let tools: ActiveToolValue | undefined
  render(
    <AssetCacheProvider assets={decodingAssets()}>
      <PlanHarness
        session={createEditorSession(projectWithUnderlay())}
        activeFloor={createActiveFloorStore(FLOOR)}
        report={(value) => (view = value)}
        reportTool={(value) => (tools = value)}
      />
    </AssetCacheProvider>,
  )
  act(() => view?.setViewport({ scale: 1, offset: { x: PLAN_OFFSET, y: PLAN_OFFSET } }))
  act(() => tools?.setTool('select'))
  await waitFor(() => expect(recorder.images.length).toBeGreaterThan(0))
  const canvas = screen.getByLabelText('Floor plan')
  stubCanvasBounds(canvas)
  // At scale 1 the underlay's top-left corner sits at the plan offset on screen.
  const inside = PLAN_OFFSET + UNDERLAY_INTERIOR_PX
  const at = (shiftX = 0) => ({
    bubbles: true,
    clientX: inside + shiftX,
    clientY: inside,
    button: 0,
  })
  return { recorder, canvas, at }
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

it('paints a dragged underlay at its live offset before the release', async () => {
  const { recorder, canvas, at } = await mountPlanWithUnderlay()
  // A click selects the underlay; a press on the selected underlay then grabs it.
  fireEvent(canvas, new MouseEvent('pointerdown', { ...at(), buttons: 1 }))
  fireEvent(canvas, new MouseEvent('pointerup', at()))
  expect(recorder.images.at(-1)?.dx).toBe(PLAN_OFFSET)

  fireEvent(canvas, new MouseEvent('pointerdown', { ...at(), buttons: 1 }))
  fireEvent(canvas, new MouseEvent('pointermove', { ...at(DRAG_DISTANCE_PX), buttons: 1 }))

  expect(recorder.images.at(-1)?.dx).toBe(PLAN_OFFSET + DRAG_DISTANCE_PX)
})

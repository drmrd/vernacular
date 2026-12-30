import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, cleanup, act } from '@testing-library/react'
import {
  useUnderlay,
  commitCalibration,
  usePlanUnderlayLayer,
  UnderlayProvider,
  type UnderlayContextValue,
  type CalibrationCommit,
  type PlanUnderlayLayer,
} from './use-underlay'
import {
  ActiveFloorProvider,
  EditorSessionProvider,
  createActiveFloorStore,
  type EditorSession,
} from '../../bridge'
import { ActiveToolContext } from '../tools/active-tool-context'
import { NotificationProvider } from '../design-system'
import { CALIBRATE_UNDERLAY, type SceneGraph, type UnderlaySceneNode } from '../../core'
import type { Viewport } from './viewport'
import { sceneGraph, sceneNode } from '../../core/scene/scene-node-test-support'

afterEach(cleanup)

function Probe({ onValue }: { onValue: (value: UnderlayContextValue) => void }) {
  onValue(useUnderlay())
  return null
}

describe('useUnderlay context value', () => {
  it('omits trace-mode controls now that underlay-corner snapping is a snap preference', () => {
    let captured: UnderlayContextValue | undefined
    render(<Probe onValue={(value) => (captured = value)} />)

    const value = captured as UnderlayContextValue
    expect('traceMode' in value).toBe(false)
    expect('setTraceMode' in value).toBe(false)
  })

  it('exposes the entered known distance as context state that starts empty', () => {
    let captured: UnderlayContextValue | undefined
    render(<Probe onValue={(value) => (captured = value)} />)

    const value = captured as UnderlayContextValue
    expect(value.knownDistance).toEqual({ text: '' })
    expect(typeof value.setKnownDistance).toBe('function')
  })
})

const ARMED_ID = 'a'

function calibrationGraph(): SceneGraph {
  const node: UnderlaySceneNode = sceneNode<UnderlaySceneNode>({
    id: `underlay:${ARMED_ID}`,
    kind: 'underlay',
    floorId: 'f',
    source: { kind: 'raster', image: { scope: 'project', contentHash: 'sha256-abc' } },
    width: 800,
    height: 600,
    placement: { offset: { x: 1000, y: 500 }, millimetersPerPixel: 10, rotation: 0 },
    opacity: 1,
    visible: true,
  })
  return sceneGraph({
    nodes: [],
    walls: [],
    rooms: [],
    underlays: [node],
    openings: [],
    dimensions: [],
    stairs: [],
    furniture: [],
  })
}

// Two pixels of the image, 50 apart.
const segment = { start: { x: 20, y: 0 }, end: { x: 70, y: 0 } }

const KNOWN_DISTANCE = '3 m'
const BLANK_DISTANCE = ''

// The armed underlay has been deleted (or never landed in the graph) by the
// time the second calibration click arrives.
function graphMissingTheArmedUnderlay(): SceneGraph {
  return sceneGraph({ ...calibrationGraph(), underlays: [] })
}

// Commits one calibration and hands back the two effects a user can observe:
// what was dispatched and what they were told.
function attemptCalibration(graph: SceneGraph, knownDistanceText: string, measured = segment) {
  const dispatch = vi.fn()
  const notify = vi.fn()
  const session = { dispatch } as unknown as CalibrationCommit['session']

  const committed = commitCalibration(measured, {
    session,
    graph,
    armedUnderlayId: ARMED_ID,
    units: 'metric',
    knownDistance: { text: knownDistanceText },
    notify,
  })

  return { dispatch, notify, committed }
}

describe('commitCalibration consumes the entered known distance', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('dispatches a calibration command derived from the supplied known-distance text without prompting', () => {
    const promptSpy = vi.spyOn(window, 'prompt').mockReturnValue(null)

    const { dispatch, notify, committed } = attemptCalibration(calibrationGraph(), KNOWN_DISTANCE)

    expect(committed).toBe(true)
    expect(dispatch).toHaveBeenCalledTimes(1)
    const command = dispatch.mock.calls[0]![0] as {
      type: unknown
      params: { floorId: unknown; underlayId: unknown; placement: unknown }
    }
    expect(command.type).toBe(CALIBRATE_UNDERLAY)
    expect(command.params.floorId).toBe('f')
    expect(command.params.underlayId).toBe('a')
    expect(typeof command.params.placement).toBe('object')
    expect(promptSpy).not.toHaveBeenCalled()
    expect(notify).not.toHaveBeenCalled()
  })

  it('scales the underlay to a distance typed as feet, a hyphen, and inches', () => {
    const { dispatch } = attemptCalibration(calibrationGraph(), `10'-6"`)

    const command = dispatch.mock.calls[0]![0] as {
      params: { placement: { millimetersPerPixel: number } }
    }
    // The distance is spread over the 50 pixels of the segment.
    expect(command.params.placement.millimetersPerPixel).toBeCloseTo(3200.4 / 50, 9)
  })

  it('tells the user the known distance is missing when the supplied text is blank, and never prompts', () => {
    const promptSpy = vi.spyOn(window, 'prompt').mockReturnValue(null)

    const { dispatch, notify, committed } = attemptCalibration(calibrationGraph(), BLANK_DISTANCE)

    expect(committed).toBe(false)
    expect(dispatch).not.toHaveBeenCalled()
    expect(notify).toHaveBeenCalledTimes(1)
    expect(notify).toHaveBeenCalledWith(expect.stringMatching(/known distance/i))
    expect(promptSpy).not.toHaveBeenCalled()
  })

  it.each([
    {
      why: 'is not a length',
      text: 'abc',
      sentence: 'Enter a number, or a length such as 2.4 m or 8 ft 6 in.',
    },
    {
      why: 'is zero',
      text: '0',
      sentence: 'Known distance must be a positive length up to 100 m',
    },
  ])('gives the sentence of the field when the supplied text $why', ({ text, sentence }) => {
    const { dispatch, notify, committed } = attemptCalibration(calibrationGraph(), text)

    expect(committed).toBe(false)
    expect(dispatch).not.toHaveBeenCalled()
    expect(notify).toHaveBeenCalledTimes(1)
    expect(notify).toHaveBeenCalledWith(sentence)
  })

  it('asks only for two different points when both clicks are on one pixel', () => {
    const samePixel = { start: segment.start, end: segment.start }

    const { dispatch, notify, committed } = attemptCalibration(
      calibrationGraph(),
      KNOWN_DISTANCE,
      samePixel,
    )

    expect(committed).toBe(false)
    expect(dispatch).not.toHaveBeenCalled()
    expect(notify).toHaveBeenCalledTimes(1)
    expect(notify).toHaveBeenCalledWith('Click two different points on the underlay.')
  })

  it('tells the user the underlay is gone when the graph holds no node for the armed id', () => {
    const { dispatch, notify, committed } = attemptCalibration(
      graphMissingTheArmedUnderlay(),
      KNOWN_DISTANCE,
    )

    expect(committed).toBe(false)
    expect(dispatch).not.toHaveBeenCalled()
    expect(notify).toHaveBeenCalledTimes(1)
    expect(notify).toHaveBeenCalledWith(expect.stringMatching(/underlay/i))
  })
})

const FLOOR_ID = 'f'
const VIEWPORT: Viewport = { scale: 1, offset: { x: 0, y: 0 } }

// Two clicks in canvas pixels. At scale 1 with no offset a click maps to world
// { x, -y }, and the pair is far enough apart to measure a real distance.
const FIRST_CLICK = { x: 1200, y: 500 }
const SECOND_CLICK = { x: 1700, y: 500 }

// jsdom reports a zero-sized canvas, which would divide the click-to-canvas
// conversion by zero; pin the rect to the canvas's own pixel size so a click
// maps one to one.
function canvasAtOrigin(): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.getBoundingClientRect = () =>
    ({ left: 0, top: 0, width: canvas.width, height: canvas.height }) as DOMRect
  return canvas
}

function clickAt(at: { x: number; y: number }) {
  return {
    clientX: at.x,
    clientY: at.y,
    currentTarget: canvasAtOrigin(),
  } as unknown as Parameters<PlanUnderlayLayer['calibration']['onPointerDown']>[0]
}

interface CalibrationHarness {
  underlay: UnderlayContextValue
  layer: PlanUnderlayLayer
}

function HarnessProbe({
  session,
  graph,
  notify,
  onValue,
}: {
  session: EditorSession
  graph: SceneGraph
  notify: (message: string) => void
  onValue: (value: CalibrationHarness) => void
}) {
  const underlay = useUnderlay()
  const layer = usePlanUnderlayLayer({
    session,
    graph,
    tool: 'calibrate',
    viewport: VIEWPORT,
    activeFloorId: FLOOR_ID,
    notify,
  })
  onValue({ underlay, layer })
  return null
}

// Arms the calibration against the underlay and enters a known distance, the
// state a user is in when they take the first of the two calibration clicks.
function mountArmedCalibration(knownDistanceText: string = KNOWN_DISTANCE) {
  const dispatch = vi.fn()
  const notify = vi.fn()
  const setTool = vi.fn()
  const graph = calibrationGraph()
  const session = {
    dispatch,
    subscribe: () => () => {},
    getSceneGraph: () => graph,
    getProject: () => ({ floors: [{ id: FLOOR_ID }], meta: { units: 'metric' } }),
  } as unknown as EditorSession
  let harness: CalibrationHarness | undefined
  render(
    <EditorSessionProvider session={session}>
      <ActiveFloorProvider store={createActiveFloorStore(FLOOR_ID)}>
        <ActiveToolContext.Provider value={{ tool: 'calibrate', setTool }}>
          <NotificationProvider>
            <UnderlayProvider>
              <HarnessProbe
                session={session}
                graph={graph}
                notify={notify}
                onValue={(value) => {
                  harness = value
                }}
              />
            </UnderlayProvider>
          </NotificationProvider>
        </ActiveToolContext.Provider>
      </ActiveFloorProvider>
    </EditorSessionProvider>,
  )
  const current = (): CalibrationHarness => harness as CalibrationHarness
  act(() => {
    current().underlay.startCalibration(ARMED_ID)
    current().underlay.setKnownDistance({ text: knownDistanceText })
  })
  return { dispatch, notify, setTool, current }
}

describe('a committed calibration disarms the underlay', () => {
  it('clears the armed underlay and returns to Select after the second click', () => {
    const { dispatch, setTool, current } = mountArmedCalibration()

    act(() => {
      current().layer.calibration.onPointerDown(clickAt(FIRST_CLICK))
    })
    act(() => {
      current().layer.calibration.onPointerDown(clickAt(SECOND_CLICK))
    })

    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(current().underlay.armedUnderlayId).toBe(null)
    expect(setTool).toHaveBeenLastCalledWith('select')
  })
})

describe('a calibration that cannot commit stays armed', () => {
  it('reports the missing known distance on the second click and leaves the underlay armed', () => {
    const { dispatch, notify, setTool, current } = mountArmedCalibration(BLANK_DISTANCE)

    act(() => {
      current().layer.calibration.onPointerDown(clickAt(FIRST_CLICK))
    })
    act(() => {
      current().layer.calibration.onPointerDown(clickAt(SECOND_CLICK))
    })

    expect(notify).toHaveBeenCalledTimes(1)
    expect(notify).toHaveBeenCalledWith(expect.stringMatching(/known distance/i))
    expect(dispatch).not.toHaveBeenCalled()
    expect(current().underlay.armedUnderlayId).toBe(ARMED_ID)
    expect(setTool).not.toHaveBeenCalledWith('select')
  })
})

describe('a calibration between two clicks on one point', () => {
  it('says so, sends nothing, and leaves the underlay armed', () => {
    const { dispatch, notify, setTool, current } = mountArmedCalibration()

    act(() => {
      current().layer.calibration.onPointerDown(clickAt(FIRST_CLICK))
    })
    act(() => {
      current().layer.calibration.onPointerDown(clickAt(FIRST_CLICK))
    })

    expect(notify).toHaveBeenCalledTimes(1)
    expect(dispatch).not.toHaveBeenCalled()
    expect(current().underlay.armedUnderlayId).toBe(ARMED_ID)
    expect(setTool).not.toHaveBeenCalledWith('select')
  })
})

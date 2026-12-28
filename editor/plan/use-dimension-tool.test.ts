import { afterEach, describe, it, expect, vi } from 'vitest'
import { act, renderHook, cleanup } from '@testing-library/react'
import { ADD_DIMENSION, type AddDimensionParams, type Point, type ProjectCommand } from '../../core'
import type { EditorSession } from '../../bridge'
import type { ToolId } from '../tools/active-tool-context'
import { wasKeystrokeClaimed } from './keyboard-guard'
import { useDimensionTool, type DimensionTool } from './use-dimension-tool'
import type { Viewport } from './viewport'

afterEach(() => {
  cleanup()
  document.body.replaceChildren()
})

const VIEWPORT: Viewport = { scale: 1, offset: { x: 0, y: 0 } }
const FLOOR_ID = 'ground'
const OTHER_FLOOR_ID = 'upper'

// Three distinct click positions in canvas pixels. At scale 1 with no offset a
// click maps to world { x, -y }, which `world` below mirrors.
const ABANDONED = { x: 100, y: 200 }
const FRESH_START = { x: 300, y: 400 }
const FRESH_END = { x: 700, y: 900 }

function world(click: { x: number; y: number }): Point {
  return { x: click.x, y: -click.y }
}

function sessionWithFloor(dispatch: ReturnType<typeof vi.fn>): EditorSession {
  return {
    dispatch,
    getProject: () => ({ floors: [{ id: FLOOR_ID }] }),
    undo: vi.fn(),
  } as unknown as EditorSession
}

// jsdom reports a zero-sized canvas, which would divide eventToCanvas by zero;
// pin the rect to the canvas's own pixel size so a click maps one-to-one.
function canvasAtOrigin(): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.getBoundingClientRect = () =>
    ({ left: 0, top: 0, width: canvas.width, height: canvas.height }) as DOMRect
  return canvas
}

function clickAt(click: { x: number; y: number }) {
  return {
    clientX: click.x,
    clientY: click.y,
    currentTarget: canvasAtOrigin(),
  } as unknown as Parameters<DimensionTool['onPointerDown']>[0]
}

// Escape is settled once every listener on the keystroke has had its say, so the
// press is flushed before the claim is read.
async function pressEscape(
  target: EventTarget = window,
  modifiers: KeyboardEventInit = {},
): Promise<KeyboardEvent> {
  const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, ...modifiers })
  await act(async () => {
    target.dispatchEvent(event)
  })
  return event
}

interface MountProps {
  tool: ToolId
  activeFloorId?: string
}

function mountDimensionTool(initialTool: ToolId = 'dimension') {
  const dispatch = vi.fn()
  const session = sessionWithFloor(dispatch)
  const view = renderHook(
    ({ tool, activeFloorId = FLOOR_ID }: MountProps) =>
      useDimensionTool({ session, tool, viewport: VIEWPORT, activeFloorId }),
    { initialProps: { tool: initialTool } as MountProps },
  )
  const click = (at: { x: number; y: number }): void => {
    act(() => {
      view.result.current.onPointerDown(clickAt(at))
    })
  }
  return { dispatch, view, click }
}

function measurementOf(dispatch: ReturnType<typeof vi.fn>): AddDimensionParams['dimension'] {
  const command = dispatch.mock.calls[0]?.[0] as ProjectCommand<typeof ADD_DIMENSION>
  expect(command.type).toBe(ADD_DIMENSION)
  return command.params.dimension
}

describe('useDimensionTool cancels a pointer measurement on Escape', () => {
  it('drops the pending start point and claims the keystroke, so the tool stays armed', async () => {
    const { dispatch, click } = mountDimensionTool()
    click(ABANDONED)

    const event = await pressEscape()

    expect(wasKeystrokeClaimed(event)).toBe(true)
    expect(dispatch).not.toHaveBeenCalled()
  })

  it('starts a fresh measurement from the next click rather than pairing the stale start', async () => {
    const { dispatch, click } = mountDimensionTool()
    click(ABANDONED)
    await pressEscape()

    click(FRESH_START)
    click(FRESH_END)

    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(measurementOf(dispatch)).toMatchObject({
      start: world(FRESH_START),
      end: world(FRESH_END),
    })
  })

  it('clears the rubber-band preview the abandoned start was anchoring', async () => {
    const { view, click } = mountDimensionTool()
    click(ABANDONED)
    act(() => {
      view.result.current.onPointerMove(clickAt(FRESH_END))
    })
    expect(view.result.current.preview).toBeDefined()

    await pressEscape()

    expect(view.result.current.preview).toBeUndefined()
  })

  it('leaves Escape unclaimed when no measurement is half taken, so the ladder moves on', async () => {
    mountDimensionTool()

    const event = await pressEscape()

    expect(wasKeystrokeClaimed(event)).toBe(false)
  })
})

describe('useDimensionTool drops a measurement the user walked away from', () => {
  it('re-arms with no stale start, so the click after a tool switch begins a fresh one', () => {
    const { dispatch, view, click } = mountDimensionTool()
    click(ABANDONED)

    view.rerender({ tool: 'select' })
    view.rerender({ tool: 'dimension' })
    click(FRESH_START)
    click(FRESH_END)

    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(measurementOf(dispatch)).toMatchObject({
      start: world(FRESH_START),
      end: world(FRESH_END),
    })
  })

  it('leaves no rubber band anchored to the abandoned start when the tool comes back', () => {
    const { view, click } = mountDimensionTool()
    click(ABANDONED)

    view.rerender({ tool: 'select' })
    view.rerender({ tool: 'dimension' })
    act(() => {
      view.result.current.onPointerMove(clickAt(FRESH_END))
    })

    expect(view.result.current.preview).toBeUndefined()
  })
})

describe('useDimensionTool drops a measurement when the active floor changes', () => {
  it('starts a fresh measurement after the active floor changes', () => {
    const { dispatch, view, click } = mountDimensionTool()
    click(ABANDONED)

    view.rerender({ tool: 'dimension', activeFloorId: OTHER_FLOOR_ID })
    click(FRESH_START)

    expect(dispatch).not.toHaveBeenCalled()
  })

  it('keeps a half-taken measurement across a re-render with the same tool and floor', () => {
    const { dispatch, view, click } = mountDimensionTool()
    click(ABANDONED)

    view.rerender({ tool: 'dimension', activeFloorId: FLOOR_ID })
    click(FRESH_START)

    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(measurementOf(dispatch)).toMatchObject({
      start: world(ABANDONED),
      end: world(FRESH_START),
    })
  })
})

const ESCAPES_OF_A_LIST: readonly (readonly [string, KeyboardEventInit])[] = [
  ['Escape', {}],
  ['Ctrl+Escape', { ctrlKey: true }],
]

function focusedList(): HTMLSelectElement {
  const list = document.body.appendChild(document.createElement('select'))
  list.focus()
  return list
}

describe('useDimensionTool leaves Escape on a focused list to the list', () => {
  it.each(ESCAPES_OF_A_LIST)(
    'does not claim %s and keeps the half-taken measurement',
    async (_press, modifiers) => {
      const { dispatch, click } = mountDimensionTool()
      click(ABANDONED)

      const event = await pressEscape(focusedList(), modifiers)
      click(FRESH_END)

      expect(wasKeystrokeClaimed(event)).toBe(false)
      expect(measurementOf(dispatch)).toMatchObject({
        start: world(ABANDONED),
        end: world(FRESH_END),
      })
    },
  )
})

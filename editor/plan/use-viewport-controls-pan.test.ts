import { describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { useViewportControls } from './use-viewport-controls'

const PAN_POINTER = 1
const OTHER_POINTER = 2
const CANVAS = { width: 800, height: 600 }

/** A canvas that holds the capture of no pointer unless a test says otherwise. */
function panCanvas(overrides: Partial<HTMLCanvasElement> = {}) {
  return {
    ...CANVAS,
    getBoundingClientRect: () => new DOMRect(0, 0, CANVAS.width, CANVAS.height),
    setPointerCapture: vi.fn(),
    releasePointerCapture: vi.fn(),
    hasPointerCapture: () => true,
    ...overrides,
  }
}

/** A pointer event of the middle button, held unless `buttons` says otherwise. */
function panEvent({ pointerId = PAN_POINTER, buttons = 4, x = 100, canvas = panCanvas() } = {}) {
  const at = { clientX: x, clientY: 100 }
  const held = { pointerId, button: 1, buttons, ...at }
  return { ...held, currentTarget: canvas, preventDefault: vi.fn() } as never
}

function mountControls() {
  const setViewport = vi.fn()
  const { result } = renderHook(() => useViewportControls({ current: null }, setViewport))
  act(() => void result.current.onPanPointerDown(panEvent()))
  return { controls: () => result.current, setViewport }
}

describe('a pan of useViewportControls', () => {
  it('is held from its press to the release of its own pointer', () => {
    const { controls } = mountControls()
    expect(controls().isPanHeld()).toBe(true)

    act(() => controls().onPanPointerUp(panEvent({ pointerId: OTHER_POINTER, buttons: 0 })))
    expect(controls().isPanHeld()).toBe(true)

    act(() => controls().onPanPointerUp(panEvent({ buttons: 0 })))
    expect(controls().isPanHeld()).toBe(false)
  })

  it.each(['onPanPointerCancel', 'onPanLostPointerCapture'] as const)(
    'ends on %s of its own pointer only, and does not move the view afterwards',
    (interruption) => {
      const { controls, setViewport } = mountControls()

      act(() => controls()[interruption](panEvent({ pointerId: OTHER_POINTER })))
      expect(controls().isPanHeld()).toBe(true)

      act(() => controls()[interruption](panEvent()))
      expect(controls().isPanHeld()).toBe(false)
      expect(controls().onPanPointerMove(panEvent({ x: 200 }))).toBe(false)
      expect(setViewport).not.toHaveBeenCalled()
    },
  )

  it('consumes every move while it runs, and follows its own pointer only', () => {
    const { controls, setViewport } = mountControls()
    const move = (pointerId: number) => controls().onPanPointerMove(panEvent({ pointerId, x: 200 }))

    act(() => expect(move(OTHER_POINTER)).toBe(true))
    expect(setViewport).not.toHaveBeenCalled()

    act(() => expect(move(PAN_POINTER)).toBe(true))
    expect(setViewport).toHaveBeenCalledTimes(1)
  })

  it('ends on a move with no button held, and leaves that move to the rest of the plan', () => {
    const { controls, setViewport } = mountControls()

    act(() => expect(controls().onPanPointerMove(panEvent({ buttons: 0, x: 200 }))).toBe(false))

    expect(controls().isPanHeld()).toBe(false)
    expect(setViewport).not.toHaveBeenCalled()
  })

  it('releases a pointer whose capture is already gone without an error', () => {
    const { controls } = mountControls()
    const canvas = panCanvas({
      hasPointerCapture: () => false,
      releasePointerCapture: () => {
        throw new DOMException('no active pointer', 'NotFoundError')
      },
    })

    expect(() =>
      act(() => controls().onPanPointerUp(panEvent({ buttons: 0, canvas: canvas as never }))),
    ).not.toThrow()
  })
})

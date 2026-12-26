import { describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { useViewportControls } from './use-viewport-controls'

const PAN_POINTER = 1
const OTHER_POINTER = 2
const CANVAS = { width: 800, height: 600 }

/** A canvas that holds the capture of every pointer unless a test says otherwise. */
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
function panEvent(
  canvas: ReturnType<typeof panCanvas>,
  { pointerId = PAN_POINTER, buttons = 4, x = 100 } = {},
) {
  const at = { clientX: x, clientY: 100 }
  const held = { pointerId, button: 1, buttons, ...at }
  return { ...held, currentTarget: canvas, preventDefault: vi.fn() } as never
}

/** The controls with a pan already pressed, and the one canvas that all its events come from. */
function mountControls(overrides: Partial<HTMLCanvasElement> = {}) {
  const canvas = panCanvas(overrides)
  const event = (of?: Parameters<typeof panEvent>[1]) => panEvent(canvas, of)
  const setViewport = vi.fn()
  const { result } = renderHook(() => useViewportControls({ current: null }, setViewport))
  act(() => void result.current.onPanPointerDown(event()))
  return { controls: () => result.current, setViewport, canvas, event }
}

describe('a pan of useViewportControls', () => {
  it('is held from its press to the release of its own pointer', () => {
    const { controls, event } = mountControls()
    expect(controls().isPanHeld()).toBe(true)

    act(() => controls().onPanPointerUp(event({ pointerId: OTHER_POINTER, buttons: 0 })))
    expect(controls().isPanHeld()).toBe(true)

    act(() => controls().onPanPointerUp(event({ buttons: 0 })))
    expect(controls().isPanHeld()).toBe(false)
  })

  it.each(['onPanPointerCancel', 'onPanLostPointerCapture'] as const)(
    'ends on %s of its own pointer only, and does not move the view afterwards',
    (interruption) => {
      const { controls, setViewport, event } = mountControls()

      act(() => controls()[interruption](event({ pointerId: OTHER_POINTER })))
      expect(controls().isPanHeld()).toBe(true)

      act(() => controls()[interruption](event()))
      expect(controls().isPanHeld()).toBe(false)
      expect(controls().onPanPointerMove(event({ x: 200 }))).toBe(false)
      expect(setViewport).not.toHaveBeenCalled()
    },
  )

  it('consumes every move while it runs, and follows its own pointer only', () => {
    const { controls, setViewport, event } = mountControls()
    const move = (pointerId: number) => controls().onPanPointerMove(event({ pointerId, x: 200 }))

    act(() => expect(move(OTHER_POINTER)).toBe(true))
    expect(setViewport).not.toHaveBeenCalled()

    act(() => expect(move(PAN_POINTER)).toBe(true))
    expect(setViewport).toHaveBeenCalledTimes(1)
  })

  it('ends on a move with no button held, and leaves that move to the rest of the plan', () => {
    const { controls, setViewport, event } = mountControls()

    act(() => expect(controls().onPanPointerMove(event({ buttons: 0, x: 200 }))).toBe(false))

    expect(controls().isPanHeld()).toBe(false)
    expect(setViewport).not.toHaveBeenCalled()
  })

  it('captures the pointer of its press', () => {
    const { canvas } = mountControls()

    expect(canvas.setPointerCapture).toHaveBeenCalledExactlyOnceWith(PAN_POINTER)
  })

  it.each([
    ['its release', 'onPanPointerUp'],
    ['a move with no button held', 'onPanPointerMove'],
  ] as const)('releases the capture on %s, of its own pointer only', (_, handler) => {
    const { controls, canvas, event } = mountControls()

    act(() => void controls()[handler](event({ pointerId: OTHER_POINTER, buttons: 0 })))
    expect(canvas.releasePointerCapture).not.toHaveBeenCalled()

    act(() => void controls()[handler](event({ buttons: 0 })))
    expect(canvas.releasePointerCapture).toHaveBeenCalledExactlyOnceWith(PAN_POINTER)
  })

  it('leaves the capture alone when its own pointer is canceled', () => {
    const { controls, canvas, event } = mountControls()

    act(() => controls().onPanPointerCancel(event()))

    expect(controls().isPanHeld()).toBe(false)
    // A new press of the same pointer ends the old pan through this path, and a release
    // there would send a lost capture into the drag that the press starts.
    expect(canvas.releasePointerCapture).not.toHaveBeenCalled()
  })

  it('releases a pointer whose capture is already gone without an error', () => {
    const { controls, event } = mountControls({
      hasPointerCapture: () => false,
      releasePointerCapture: () => {
        throw new DOMException('no active pointer', 'NotFoundError')
      },
    })

    expect(() => act(() => controls().onPanPointerUp(event({ buttons: 0 })))).not.toThrow()
  })
})

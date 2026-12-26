import { act } from '@testing-library/react'
import { vi } from 'vitest'

export type Deferred<T> = {
  promise: Promise<T>
  resolve: (value: T) => void
  reject: (reason: Error) => void
}

export function defer<T>(): Deferred<T> {
  let resolve: (value: T) => void = () => {}
  let reject: (reason: Error) => void = () => {}
  const promise = new Promise<T>((done, fail) => {
    resolve = done
    reject = fail
  })
  return { promise, resolve, reject }
}

// act flushes React's effects and state updates; one microtask turn lets a promise reaction run.
export async function settle(resolve: () => void): Promise<void> {
  await act(async () => {
    resolve()
    await Promise.resolve()
  })
}

/** A stand-in renderer whose init() settles when the test says so and that notes when it ran. */
export interface FakeRenderer {
  init: ReturnType<typeof vi.fn>
  running: boolean
}

export function buildFakeRenderer(started: Deferred<void>): FakeRenderer {
  const renderer: FakeRenderer = {
    running: false,
    init: vi.fn(() =>
      started.promise.then(() => {
        renderer.running = true
      }),
    ),
  }
  return renderer
}

const CANVAS_SIZE = 64

/** The slice of a renderer that the library configures and the live view's frame loop touches. */
export function standInRenderer(started: Deferred<void>) {
  return {
    domElement: document.createElement('canvas'),
    toneMapping: 0,
    outputColorSpace: 'srgb-linear',
    render: () => {},
    setSize: () => {},
    setPixelRatio: () => {},
    getPixelRatio: () => 1,
    shadowMap: { enabled: false, type: 0 },
    init: () => started.promise,
  }
}

// jsdom has no layout. The library's Canvas configures only once its container measures larger
// than zero, so the observer fires on observe and the container reports a fixed size.
export function installCanvasLayout(): void {
  class FakeResizeObserver {
    constructor(private readonly callback: () => void) {}
    observe() {
      this.callback()
    }
    unobserve() {}
    disconnect() {}
  }
  vi.stubGlobal('ResizeObserver', FakeResizeObserver)
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
    x: 0,
    y: 0,
    top: 0,
    left: 0,
    right: CANVAS_SIZE,
    bottom: CANVAS_SIZE,
    width: CANVAS_SIZE,
    height: CANVAS_SIZE,
    toJSON: () => ({}),
  })
}

// Vitest fails the whole run on an unhandled rejection but names no test. This listener records
// the rejections that Node reports while one case runs, so the case that caused one fails itself.
// Node reports a rejection after the microtask queue drains, hence the timer turn before reading.
export function recordUnhandledRejections(): { read: () => Promise<unknown[]>; stop: () => void } {
  const seen: unknown[] = []
  const listener = (reason: unknown): void => {
    seen.push(reason)
  }
  process.on('unhandledRejection', listener)
  return {
    read: async () => {
      await new Promise((turn) => setTimeout(turn, 0))
      return seen
    },
    stop: () => process.off('unhandledRejection', listener),
  }
}

import { act, cleanup, render, renderHook } from '@testing-library/react'
import { useEffect } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { FrameSizeState } from './drawn-frame-size'
import { LiveSceneFrameSignal, useDrawnRevision } from './live-scene-frame-signal'
import type { TextureStatus } from './texture-cache'

type FrameCallback = (state: FrameSizeState, delta: number) => void

// The 3D library's frame hook is the collaborator of the signal. Subscribers are kept while
// mounted, and `drawFrame` calls them with a frame state the way a drawn frame does.
const frameLoop = vi.hoisted(() => {
  const subscribers = new Set<{ current: (state: never, delta: number) => void }>()
  return { subscribers, invalidate: vi.fn() }
})

vi.mock('@react-three/fiber', () => ({
  useThree: (select: (state: { invalidate: () => void }) => unknown) =>
    select({ invalidate: frameLoop.invalidate }),
  useFrame: (callback: FrameCallback) => {
    useEffect(() => {
      const subscriber = { current: callback }
      frameLoop.subscribers.add(subscriber)
      return () => {
        frameLoop.subscribers.delete(subscriber)
      }
    })
  },
}))

const CANVAS_SIZE = { width: 800, height: 600 }

function countedFrame(): FrameSizeState {
  return {
    gl: { domElement: { ...CANVAS_SIZE }, getPixelRatio: () => 1 },
    size: CANVAS_SIZE,
    camera: { aspect: CANVAS_SIZE.width / CANVAS_SIZE.height },
  }
}

function frameWithNarrowBuffer(): FrameSizeState {
  return {
    ...countedFrame(),
    gl: { domElement: { width: 799, height: 600 }, getPixelRatio: () => 1 },
  }
}

function frameWithStaleAspect(): FrameSizeState {
  return { ...countedFrame(), camera: { aspect: 1 } }
}

function drawFrame(state: FrameSizeState) {
  act(() => {
    for (const subscriber of frameLoop.subscribers) {
      subscriber.current(state as never, 0)
    }
  })
}

function renderSignal(initiallyHeld = false, initialGround: TextureStatus = 'ready') {
  const onDrawnRevision = vi.fn()
  const onDrawnFrame = vi.fn()
  const current = { revision: 1, held: initiallyHeld, groundTexture: initialGround }
  const signal = () => (
    <LiveSceneFrameSignal
      held={current.held}
      revision={current.revision}
      groundTexture={current.groundTexture}
      onDrawnRevision={onDrawnRevision}
      onDrawnFrame={onDrawnFrame}
    />
  )
  const view = render(signal())
  const change = (changes: Partial<typeof current>) => {
    Object.assign(current, changes)
    view.rerender(signal())
  }
  const showRevision = (revision: number) => change({ revision, held: false })
  const setHeld = (held: boolean) => change({ held })
  const setGroundTexture = (groundTexture: TextureStatus) => change({ groundTexture })
  return { onDrawnRevision, onDrawnFrame, showRevision, setHeld, setGroundTexture }
}

describe('LiveSceneFrameSignal', () => {
  afterEach(() => {
    cleanup()
    frameLoop.subscribers.clear()
    frameLoop.invalidate.mockClear()
  })

  it('reports the drawn revision and the drawn frame once after a counted frame', () => {
    const { onDrawnRevision, onDrawnFrame } = renderSignal()

    drawFrame(countedFrame())

    expect(onDrawnRevision).toHaveBeenCalledTimes(1)
    expect(onDrawnRevision).toHaveBeenCalledWith(1)
    expect(onDrawnFrame).toHaveBeenCalledTimes(1)
  })

  it('reports nothing for a frame whose buffer does not match the canvas size', () => {
    const { onDrawnRevision, onDrawnFrame } = renderSignal()

    drawFrame(frameWithNarrowBuffer())

    expect(onDrawnRevision).not.toHaveBeenCalled()
    expect(onDrawnFrame).not.toHaveBeenCalled()
  })

  it('reports nothing for a frame whose camera aspect is stale', () => {
    const { onDrawnRevision, onDrawnFrame } = renderSignal()

    drawFrame(frameWithStaleAspect())

    expect(onDrawnRevision).not.toHaveBeenCalled()
    expect(onDrawnFrame).not.toHaveBeenCalled()
  })

  it('reports a revision once but every counted frame at that revision', () => {
    const { onDrawnRevision, onDrawnFrame } = renderSignal()

    drawFrame(countedFrame())
    drawFrame(countedFrame())
    drawFrame(countedFrame())

    expect(onDrawnRevision).toHaveBeenCalledTimes(1)
    expect(onDrawnFrame).toHaveBeenCalledTimes(3)
  })

  it('reports a new revision only on the first counted frame after it arrives', () => {
    const { onDrawnRevision, showRevision } = renderSignal()
    drawFrame(countedFrame())

    showRevision(2)
    drawFrame(frameWithNarrowBuffer())

    expect(onDrawnRevision).not.toHaveBeenCalledWith(2)

    drawFrame(countedFrame())

    expect(onDrawnRevision).toHaveBeenLastCalledWith(2)
    expect(onDrawnRevision).toHaveBeenCalledTimes(2)
  })

  it('reports nothing for a counted frame while held', () => {
    const { onDrawnRevision, onDrawnFrame } = renderSignal(true)

    drawFrame(countedFrame())

    expect(onDrawnRevision).not.toHaveBeenCalled()
    expect(onDrawnFrame).not.toHaveBeenCalled()
  })

  it('reports the first counted frame after a release, not the frame drawn while held', () => {
    const { onDrawnRevision, onDrawnFrame, setHeld } = renderSignal(true)
    drawFrame(countedFrame())

    setHeld(false)
    drawFrame(countedFrame())

    expect(onDrawnFrame).toHaveBeenCalledTimes(1)
    expect(onDrawnRevision).toHaveBeenCalledTimes(1)
    expect(onDrawnRevision).toHaveBeenCalledWith(1)
  })

  it('reports an already reported revision again on the first counted frame after a hold', () => {
    const { onDrawnRevision, setHeld } = renderSignal()
    drawFrame(countedFrame())
    expect(onDrawnRevision).toHaveBeenCalledTimes(1)

    setHeld(true)
    setHeld(false)
    drawFrame(countedFrame())

    expect(onDrawnRevision).toHaveBeenCalledTimes(2)
    expect(onDrawnRevision).toHaveBeenLastCalledWith(1)
  })

  it('asks for a frame when the hold is released, since the frames drawn during it were skipped', () => {
    const { setHeld } = renderSignal(true)
    expect(frameLoop.invalidate).not.toHaveBeenCalled()

    setHeld(false)

    expect(frameLoop.invalidate).toHaveBeenCalledTimes(1)
  })

  it('asks for a frame when the ground texture fails to load, since the scene does not change', () => {
    const { setGroundTexture } = renderSignal(false, 'loading')
    expect(frameLoop.invalidate).not.toHaveBeenCalled()

    setGroundTexture('failed')

    expect(frameLoop.invalidate).toHaveBeenCalledTimes(1)
  })

  it('asks for a frame when the ground texture finishes loading', () => {
    const { setGroundTexture } = renderSignal(false, 'loading')
    expect(frameLoop.invalidate).not.toHaveBeenCalled()

    setGroundTexture('ready')

    expect(frameLoop.invalidate).toHaveBeenCalledTimes(1)
  })

  it('asks for no frame when it mounts with the ground texture already ready', () => {
    renderSignal(false, 'ready')

    expect(frameLoop.invalidate).not.toHaveBeenCalled()
  })

  it('asks for no frame while the ground texture stays loading across rerenders', () => {
    const { setGroundTexture, showRevision } = renderSignal(false, 'loading')

    setGroundTexture('loading')
    showRevision(2)

    expect(frameLoop.invalidate).not.toHaveBeenCalled()
  })

  it('asks for no frame when a ready ground texture starts loading again', () => {
    const { setGroundTexture } = renderSignal(false, 'ready')

    setGroundTexture('loading')

    expect(frameLoop.invalidate).not.toHaveBeenCalled()
  })

  it('asks for no frame when a rerender keeps the hold off', () => {
    const { setHeld, showRevision } = renderSignal()

    setHeld(false)
    showRevision(2)

    expect(frameLoop.invalidate).not.toHaveBeenCalled()
  })
})

describe('useDrawnRevision', () => {
  it('starts without a drawn revision and holds the revision that was noted', () => {
    const { result } = renderHook(() => useDrawnRevision(false))

    expect(result.current.drawnRevision).toBeNull()

    act(() => {
      result.current.noteDrawnRevision(4)
    })

    expect(result.current.drawnRevision).toBe(4)
  })

  it('withdraws the drawn revision while held, and remembers the first frame was drawn', () => {
    const { result, rerender } = renderHook(({ held }) => useDrawnRevision(held), {
      initialProps: { held: false },
    })
    act(() => {
      result.current.noteDrawnRevision(1)
    })
    expect(result.current.firstFrameDrawn).toBe(true)

    rerender({ held: true })

    expect(result.current.drawnRevision).toBeNull()
    expect(result.current.firstFrameDrawn).toBe(true)
  })

  it('keeps the drawn revision empty after a release until a new revision is noted', () => {
    const { result, rerender } = renderHook(({ held }) => useDrawnRevision(held), {
      initialProps: { held: false },
    })
    act(() => {
      result.current.noteDrawnRevision(1)
    })

    rerender({ held: true })
    rerender({ held: false })
    expect(result.current.drawnRevision).toBeNull()

    act(() => {
      result.current.noteDrawnRevision(1)
    })
    expect(result.current.drawnRevision).toBe(1)
  })

  it('does not publish a revision noted while held, during the hold or after the release', () => {
    const { result, rerender } = renderHook(({ held }) => useDrawnRevision(held), {
      initialProps: { held: true },
    })

    act(() => {
      result.current.noteDrawnRevision(2)
    })
    expect(result.current.drawnRevision).toBeNull()
    expect(result.current.firstFrameDrawn).toBe(false)

    rerender({ held: false })
    expect(result.current.drawnRevision).toBeNull()
    expect(result.current.firstFrameDrawn).toBe(false)
  })
})

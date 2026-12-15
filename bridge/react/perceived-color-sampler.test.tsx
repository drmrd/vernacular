import { act, cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { SurfaceRef } from '../../core'
import { createPerceivedColorStore } from '../perceived-color/perceived-color-store'
import { PerceivedColorSampler } from './perceived-color-sampler'
import { drawFrame, frameSubscribers, threeState } from './fiber-frame-test-support'

vi.mock('@react-three/fiber', async () =>
  (await import('./fiber-frame-test-support')).fiberStandIn(),
)

const canvas = vi.hoisted(() => ({ canRead: true }))
const GRAY_BYTE = 128
const GRAY_PATCH_BYTES = 9 * 4

// The jsdom canvas cannot give a 2D context, so the reader is a flat gray buffer, or none at all
// while a test says the canvas cannot be read yet.
vi.mock('../../engine', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../engine')>()),
  createCanvasPixelReader: () =>
    canvas.canRead
      ? {
          width: 100,
          height: 100,
          readPixels: () => new Uint8ClampedArray(GRAY_PATCH_BYTES).fill(GRAY_BYTE),
        }
      : null,
}))

const wallFace: SurfaceRef = { kind: 'wall-face', wallId: 'w1', side: 'left' }
const NDC_ORIGIN = { x: 0, y: 0 }
const invalidate = threeState.invalidate

function requestSample(store: ReturnType<typeof createPerceivedColorStore>): void {
  act(() => {
    store.requestSample(wallFace, NDC_ORIGIN)
  })
}

describe('PerceivedColorSampler on an on-demand frame loop', () => {
  const store = createPerceivedColorStore()

  beforeEach(() => {
    canvas.canRead = true
    store.clear()
    invalidate.mockClear()
  })

  afterEach(() => {
    cleanup()
    expect(frameSubscribers.size).toBe(0)
  })

  describe('while mounted', () => {
    beforeEach(() => {
      render(<PerceivedColorSampler store={store} />)
    })

    it('asks for a frame when a sample is requested, without any frame running', () => {
      expect(invalidate).not.toHaveBeenCalled()

      requestSample(store)

      expect(invalidate).toHaveBeenCalled()
    })

    it('stops asking for frames once the sample has been taken', () => {
      requestSample(store)
      expect(invalidate).toHaveBeenCalled()

      drawFrame()
      expect(store.getSample()).not.toBeNull()
      expect(store.getRequest()).toBeNull()
      invalidate.mockClear()

      drawFrame()
      drawFrame()

      expect(invalidate).not.toHaveBeenCalled()
    })

    it('stops listening to the store once unmounted', () => {
      cleanup()

      requestSample(store)

      expect(invalidate).not.toHaveBeenCalled()
    })
  })

  it('asks for a frame at mount when a sample was already requested, without any frame running', () => {
    requestSample(store)
    invalidate.mockClear()

    render(<PerceivedColorSampler store={store} />)

    expect(invalidate).toHaveBeenCalled()
  })

  describe('while the canvas cannot be read yet', () => {
    beforeEach(() => {
      canvas.canRead = false
      render(<PerceivedColorSampler store={store} />)
    })

    it('asks for another frame on each frame while the request is pending', () => {
      requestSample(store)
      invalidate.mockClear()

      drawFrame()
      expect(store.getRequest()).not.toBeNull()
      expect(invalidate).toHaveBeenCalledTimes(1)

      drawFrame()
      expect(invalidate).toHaveBeenCalledTimes(2)
    })
  })
})

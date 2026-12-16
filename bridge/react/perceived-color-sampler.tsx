import { useCallback, useEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'

import { createCanvasPixelReader } from '../../engine'
import type { PerceivedColorStore } from '../perceived-color/perceived-color-store'

import { fulfillPerceivedColorSample } from './fulfill-perceived-color-sample'
import { useRequestFrame } from './use-request-frame'

// Priority 2 so this callback runs AFTER the ambient-occlusion render
// takeover, which draws at priority 1 (see
// ambient-occlusion-render-takeover.tsx). Reading before that draw would
// sample the previous frame's pixels instead of the one just composited.
const SAMPLE_PRIORITY = 2

// This component exists apart from `PerceivedColorSampler` below because
// `useThree`, `useMemo`, and `useFrame` must run on every render: React
// forbids calling hooks conditionally, so the null check for `store` has to
// live in that outer wrapper instead of guarding these hooks directly. Do
// not fold the two components back together.
//
// The read happens inside the frame callback because the renderer does not
// preserve its drawing buffer: the buffer holds a frame's pixels only until
// the compositor takes it, so a readback from outside the frame reads an
// already-cleared buffer, exactly as documented for the end-to-end helpers
// in e2e/tests/scene-helpers.ts. Sampling inside the frame is also what
// makes the value trustworthy: at that moment the pixels are already
// tone-mapped, already sRGB-encoded, and the occlusion pass has already
// composited.
function ActivePerceivedColorSampler({ store }: { store: PerceivedColorStore }) {
  const canvas = useThree((state) => state.gl.domElement)
  const reader = useMemo(() => createCanvasPixelReader(canvas), [canvas])

  const requestFrame = useRequestFrame()

  const requestFrameIfPending = useCallback(() => {
    if (store.getRequest() !== null) requestFrame()
  }, [store, requestFrame])

  // The canvas draws on demand, so a request made on an idle view, or already pending at mount, needs a frame to be fulfilled.
  useEffect(() => {
    requestFrameIfPending()
    return store.subscribe(requestFrameIfPending)
  }, [store, requestFrameIfPending])

  useFrame(() => {
    fulfillPerceivedColorSample(store, reader)
    // Keep drawing until the request is fulfilled (the canvas may not be readable yet), then go idle.
    requestFrameIfPending()
  }, SAMPLE_PRIORITY)

  return null
}

/**
 * Fulfills pending perceived-color requests once per frame, sampling the
 * live canvas at whatever point was last requested. Renders nothing; it
 * only registers the per-frame read, and registers no work at all when
 * there is no store to read requests from.
 *
 * The null check lives here rather than inside `ActivePerceivedColorSampler`
 * so that component's hooks are never called conditionally.
 */
export function PerceivedColorSampler({ store }: { store: PerceivedColorStore | null }) {
  if (store === null) return null
  return <ActivePerceivedColorSampler store={store} />
}

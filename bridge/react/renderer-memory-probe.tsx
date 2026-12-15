import { useFrame, useThree } from '@react-three/fiber'
import { useRef } from 'react'

import { e2eRuntimeFlagSet } from './e2e-runtime-flag'
import { writeRendererFrames, writeRendererMemory } from './renderer-memory-attributes'

// After the ambient-occlusion takeover's draw (1), so the counts include everything that frame drew.
const RENDERER_MEMORY_PRIORITY = 4

function RendererMemoryWriter() {
  const gl = useThree((state) => state.gl)
  const frames = useRef(0)
  useFrame(() => {
    frames.current += 1
    writeRendererFrames(gl.domElement, frames.current)
    writeRendererMemory(gl.domElement, gl)
  }, RENDERER_MEMORY_PRIORITY)
  return null
}

/**
 * A test-only reader of the live renderer's resource counts: after each drawn frame it writes the
 * geometry and texture counts onto the canvas as data attributes, so an end-to-end test can check
 * that discarded scene builds free their GPU resources. It also writes the running frame count as
 * `data-renderer-frames`, so a test can tell an idle live view, which draws on demand, from one
 * that keeps drawing. It renders nothing, and registers no
 * per-frame work, unless the `?e2e` runtime flag is set, so it is inert in normal use.
 */
export function RendererMemoryProbe() {
  if (!e2eRuntimeFlagSet(window.location.search)) return null
  return <RendererMemoryWriter />
}

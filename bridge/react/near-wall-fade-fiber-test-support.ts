import type { FrameCallback, FrameRecorder } from './near-wall-fade-frame-test-support'

/** The stand-in for the 3D library: `useFrame` records its callback and `useThree` exposes `invalidate`. */
export function fiberStandIn(frames: FrameRecorder) {
  return {
    useFrame: (callback: FrameCallback | undefined) => {
      frames.onFrame = callback
    },
    useThree: (select: (state: { invalidate: () => void }) => unknown) =>
      select({ invalidate: frames.invalidate }),
  }
}

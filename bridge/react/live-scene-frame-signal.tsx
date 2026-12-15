import { useFrame } from '@react-three/fiber'
import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import { frameMatchesCanvasSize } from './drawn-frame-size'
import type { TextureStatus } from './texture-cache'
import { useRequestFrame } from './use-request-frame'

// The live canvas's per-frame readiness signal, extracted from the scene view so that
// file stays within its size budget: the drawn scene revision the readiness boundary
// reads, and the in-canvas component that reports every counted frame to both readers
// that wait on one. A frame counts only when it was drawn at the size the renderer holds for the canvas.

// The scene revision of the last counted frame on this mount, null until the first one, and
// null again while the lighting hold is on. The wrapper advertises it so the editor pane's
// readiness observer knows the scene has actually drawn, not merely mounted. firstFrameDrawn
// latches at the first report apart from it, so the pane keeps showing the scene through a hold.
// eslint-disable-next-line react-refresh/only-export-components -- a hook, not a component, exported alongside LiveSceneFrameSignal because the two travel together everywhere they are used
export function useDrawnRevision(held: boolean): {
  drawnRevision: number | null
  firstFrameDrawn: boolean
  noteDrawnRevision: (revision: number) => void
} {
  const [drawnRevision, setDrawnRevision] = useState<number | null>(null)
  const [firstFrameDrawn, setFirstFrameDrawn] = useState(false)
  // React's "adjust state when a prop changes" pattern: reset during render, not in an effect.
  if (held && drawnRevision !== null) setDrawnRevision(null)
  const noteDrawnRevision = useCallback(
    (revision: number) => {
      if (held) return
      setDrawnRevision(revision)
      setFirstFrameDrawn(true)
    },
    [held],
  )
  return { drawnRevision, firstFrameDrawn, noteDrawnRevision }
}

// After AO_RENDER_PRIORITY (1) and SAMPLE_PRIORITY (2), so this fires once the frame is actually fully drawn.
const FRAME_SIGNAL_PRIORITY = 3

export interface LiveSceneFrameSignalProps {
  /** The scene revision the canvas holds in this commit. */
  revision: number
  /** Called once per revision, on the first counted frame that drew it. */
  onDrawnRevision: (revision: number) => void
  /** Called on every counted frame (feeds the live-view readiness facts). */
  onDrawnFrame: () => void
  /** While true no frame counts, and the next counted frame after it reports its revision again. */
  held: boolean
  /** The ground texture's load status; leaving 'loading' requests one frame. */
  groundTexture: TextureStatus
}

// Reports each counted frame to the two readers that wait on one. The drawn revision is
// reported once per revision per hold, so the ref keeps every later frame from updating state.
// The live-view readiness fact re-arms instead: a pipeline build clears it and the first
// counted frame after that build settles has to set it again, so onDrawnFrame fires on
// every counted frame. A frame the size check rejects reports nothing. Releasing the hold
// requests one frame, since a frame drawn before the release committed was skipped and an idle
// canvas draws no other; the ground texture leaving 'loading' requests one for the same reason.
export function LiveSceneFrameSignal({
  revision,
  onDrawnRevision,
  onDrawnFrame,
  held,
  groundTexture,
}: LiveSceneFrameSignalProps) {
  const reportedRevisionRef = useRef<number | null>(null)
  // The two refs seed differently on purpose: a mount starts not held, and seeding the ground
  // flag from the prop means a mount requests no frame, only a later change out of 'loading' does.
  const wasHeldRef = useRef(false)
  const wasGroundLoadingRef = useRef(groundTexture === 'loading')
  const requestFrame = useRequestFrame()
  useLayoutEffect(() => {
    const isGroundLoading = groundTexture === 'loading'
    if (wasGroundLoadingRef.current && !isGroundLoading) requestFrame()
    wasGroundLoadingRef.current = isGroundLoading
  }, [groundTexture, requestFrame])
  useLayoutEffect(() => {
    if (held) {
      reportedRevisionRef.current = null
      wasHeldRef.current = true
    } else if (wasHeldRef.current) {
      wasHeldRef.current = false
      requestFrame()
    }
  }, [held, requestFrame])
  useFrame((state) => {
    if (held) return
    if (!frameMatchesCanvasSize(state)) return
    onDrawnFrame()
    if (reportedRevisionRef.current === revision) return
    reportedRevisionRef.current = revision
    onDrawnRevision(revision)
  }, FRAME_SIGNAL_PRIORITY)
  return null
}

import { useEffect, useLayoutEffect, useRef } from 'react'

import type { FramedScene } from '../../engine'
import { useRequestFrame } from './use-request-frame'

/** The framed scene to draw and the report that it is now drawn (FramedSceneState.onSceneAttached). */
export interface LiveSceneRootProps {
  framed: FramedScene
  onAttached: (scene: FramedScene) => () => void
  /** While true nothing is drawn and nothing is reported attached. */
  held: boolean
  /** Changes when the scene updates in place; the view then draws a frame. */
  sceneVersion: number
}

/**
 * Draws the framed scene root inside the Canvas and reports it attached. The layout effect runs
 * in React Three Fiber's own React root, after the commit that detaches the replaced root and
 * attaches this one, so what the replaced scene drew can be freed then and not while a frame can
 * still draw it. Drawing and reporting sit in one component so they cannot drift apart.
 */
export function LiveSceneRoot({ framed, onAttached, held, sceneVersion }: LiveSceneRootProps) {
  useFrameOnInPlaceUpdate(framed, sceneVersion)
  useLayoutEffect(() => (held ? undefined : onAttached(framed)), [framed, onAttached, held])
  if (held) return null
  // Key the primitive on the rebuilt group so a new scene replaces the old one: React Three
  // Fiber does not re-attach a <primitive> when its object prop changes in place, only when the
  // element remounts.
  return <primitive key={framed.root.uuid} object={framed.root} />
}

// A new root invalidates through React Three Fiber; an update that keeps the root changes only
// the version, so it asks for a frame itself.
function useFrameOnInPlaceUpdate(framed: FramedScene, sceneVersion: number) {
  const requestFrame = useRequestFrame()
  const previous = useRef({ framed, sceneVersion })
  useEffect(() => {
    const { framed: priorFramed, sceneVersion: priorVersion } = previous.current
    previous.current = { framed, sceneVersion }
    if (priorFramed === framed && priorVersion !== sceneVersion) requestFrame()
  }, [framed, sceneVersion, requestFrame])
}

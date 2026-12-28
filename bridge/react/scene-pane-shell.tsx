import { useCallback, useState, type ReactNode } from 'react'
import { aimReticleStyle } from './aim-reticle-style'
import { CameraControlsHint } from './camera-controls-hint'
import { dropMarkedText } from './marked-text'
import { SceneChrome } from './scene-chrome'
import { useSceneChromeHidden } from './scene-chrome-context'
import type { NavMode } from './scene-nav-toolbar'
import { useHeldScenePlacement } from './scene-placement-context'
import { placementHintMode, placementTakesPointer } from './scene-placement-gate'
import { usePointerLockedWithin } from './use-pointer-locked-within'
import './scene-pane-shell.css'

// Tracks whether a pointer drag is underway on the preview pane so the cursor can switch
// between grab and grabbing. Native canvas pointer events bubble to the pane wrapper, so
// an orbit or look drag flips this; pointer up or leaving the pane clears it.
function useDragging() {
  const [dragging, setDragging] = useState(false)
  const start = useCallback(() => setDragging(true), [])
  const stop = useCallback(() => setDragging(false), [])
  return {
    dragging,
    paneHandlers: { onPointerDown: start, onPointerUp: stop, onPointerLeave: stop },
  }
}

// The camera pane's floor within the preview column: even when the nav toolbar above it
// wraps onto every row it has, the canvas keeps at least this share of the column's height
// (issue #457). The toolbar carries min-height: 0 and overflow-y: auto in
// scene-nav-toolbar.css so it shrinks to whatever share this leaves it and scrolls
// internally instead of pushing the canvas below a usable size.
export const CAMERA_PANE_MIN_HEIGHT_SHARE = '55%'

function paneCursor(chromeHidden: boolean, dragging: boolean): string | undefined {
  if (chromeHidden) return undefined
  return dragging ? 'grabbing' : 'grab'
}

function AimReticle() {
  return <div className="aim-reticle" aria-hidden="true" style={aimReticleStyle()} />
}

// The interactive preview pane: it wraps the canvas and overlay (passed as children), shows
// the grab/grabbing cursor that signals the canvas is draggable, and overlays the per-mode
// controls hint and, in walk mode with the aim guide on, the aim dot. The dot also shows while a
// placement takes the captured pointer, whatever the aim guide says: no cursor exists then, so it
// is the only sign of where a click places. Both are scene chrome, so a mounted failure view hides
// them, and both are inert to pointer events, so they never block a drag.
export function ScenePaneShell({
  mode,
  aimGuide,
  children,
}: {
  mode: NavMode
  aimGuide: boolean
  children: ReactNode
}) {
  const { dragging, paneHandlers } = useDragging()
  const chromeHidden = useSceneChromeHidden()
  const [pane, setPane] = useState<HTMLDivElement | null>(null)
  const placement = useHeldScenePlacement()
  const pointerState = { held: placement !== null, mode, locked: usePointerLockedWithin(pane) }
  const aimDotShown = (mode === 'walk' && aimGuide) || placementTakesPointer(pointerState)
  return (
    <div
      ref={setPane}
      className="scene-camera-pane"
      style={{
        position: 'relative',
        flex: 1,
        minHeight: CAMERA_PANE_MIN_HEIGHT_SHARE,
        cursor: paneCursor(chromeHidden, dragging),
      }}
      onPointerDownCapture={dropMarkedText}
      {...paneHandlers}
    >
      {children}
      <SceneChrome>
        {aimDotShown ? <AimReticle /> : null}
        <CameraControlsHint
          mode={placementHintMode(pointerState)}
          placedName={placement?.placedName}
        />
      </SceneChrome>
    </div>
  )
}

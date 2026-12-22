import type { WalkSession } from './walk-session'

type CaptureSession = Pick<WalkSession, 'domElement' | 'placing'>

/** The canvas listeners of a walk session that capture the pointer for look on a click. */
interface WalkCaptureListeners {
  onPointerDown: () => void
  onClick: () => void
}

/**
 * While a placement is held a click places, so it leaves the pointer free to aim. The session
 * decides at the press: the release that places can end the placement before the browser sends
 * the click, and that click must not capture the pointer either. A click with no press before it
 * goes by whether a placement is held at the click.
 */
function walkCaptureListeners({ domElement, placing }: CaptureSession): WalkCaptureListeners {
  const placingNow = () => placing?.() === true
  let placingAtPress = false
  return {
    onPointerDown: () => {
      placingAtPress = placingNow()
    },
    onClick: () => {
      const placed = placingAtPress || placingNow()
      placingAtPress = false
      if (!placed) void domElement.requestPointerLock()
    },
  }
}

/** Listens on the canvas for the clicks that capture the pointer; returns the teardown. */
export function listenForPointerCapture(session: CaptureSession): () => void {
  const { domElement } = session
  const { onPointerDown, onClick } = walkCaptureListeners(session)
  domElement.addEventListener('pointerdown', onPointerDown)
  domElement.addEventListener('click', onClick)
  return () => {
    domElement.removeEventListener('pointerdown', onPointerDown)
    domElement.removeEventListener('click', onClick)
  }
}

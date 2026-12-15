import { useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import type { Vector3 } from '../../core'
import { createOrbitController, type OrbitController } from '../../engine'
import type { SavedCamera } from '../scene-session/scene-session-store'
import { cameraPositionOf } from './scene-camera-seed'
import { useRequestFrame } from './use-request-frame'

interface OrbitCameraControlsProps {
  enabled: boolean
  /**
   * The pivot the first controller starts on. A controller built again in one mount
   * starts where the last one stopped.
   */
  initialTarget: Vector3
  /** A pivot to move to when it changes; null keeps the controller's own pivot. */
  target: Vector3 | null
  onUserControl: () => void
  onLeave: (camera: SavedCamera) => void
}

/**
 * Calls `notify` on a pointer press or a wheel turn on the canvas, and `redraw` whenever the
 * controls move the camera. Returns a function that removes every listener.
 */
function listenForCameraActivity(
  controller: OrbitController,
  domElement: HTMLElement,
  listeners: { notify: () => void; redraw: () => void },
): () => void {
  const { notify, redraw } = listeners
  domElement.addEventListener('pointerdown', notify)
  domElement.addEventListener('wheel', notify, { passive: true })
  const stopRedrawing = controller.onChange(redraw)
  return () => {
    domElement.removeEventListener('pointerdown', notify)
    domElement.removeEventListener('wheel', notify)
    stopRedrawing()
  }
}

/**
 * Wires the engine orbit facade to the live camera and canvas so a drag orbits, a
 * secondary drag pans, and the wheel zooms. It holds the facade, not a three
 * OrbitControls instance, so this bridge file does not import three (rules.md rule
 * 1). The first controller starts on `initialTarget`, and one built again in the same
 * mount starts on the pivot the last one held, so a remount can resume the pivot the
 * departing canvas turned around. It marks the camera as user-controlled on a pointer
 * press or a wheel turn through listeners it owns on the canvas, which is what tells the
 * pane to stop reframing on edits. On the way out it reports the camera position and the
 * orbit pivot through onLeave, so a session that outlives this canvas can reopen the
 * next one looking where this one looked.
 */
export function OrbitCameraControls({
  enabled,
  initialTarget,
  target,
  onUserControl,
  onLeave,
}: OrbitCameraControlsProps) {
  const camera = useThree((state) => state.camera)
  const domElement = useThree((state) => state.gl.domElement)
  const redraw = useRequestFrame()
  const controllerRef = useRef<OrbitController | null>(null)
  // Held in refs so a new identity of these props never rebuilds the controller.
  const callbacksRef = useRef({ onLeave, onUserControl })
  callbacksRef.current = { onLeave, onUserControl }
  const notify = () => callbacksRef.current.onUserControl()
  // The next controller starts here; each cleanup stores the pivot it held, so a camera or
  // canvas change inside one mount does not reset a panned pivot.
  const startTargetRef = useRef(initialTarget)
  // The last pivot handed to the controller. It starts as the first target because the
  // construction already placed the pivot, and strict mode runs each effect twice on
  // mount, so comparing identity is what keeps the second run from moving the pivot.
  const appliedTargetRef = useRef(target)

  // Construct exactly one controller for this camera and canvas, and mark the camera
  // as user-controlled when the user presses on it or turns the wheel. The camera and
  // the pivot are read on the way out, before the controller is disposed of, so they are
  // still the ones the user was looking through.
  useEffect(() => {
    const controller = createOrbitController(camera, domElement)
    controller.setTarget(startTargetRef.current)
    controllerRef.current = controller
    const stopListening = listenForCameraActivity(controller, domElement, { notify, redraw })
    return () => {
      stopListening()
      const pivot = controller.getTarget()
      startTargetRef.current = pivot
      callbacksRef.current.onLeave({ position: cameraPositionOf(camera), orbitTarget: pivot })
      controller.dispose()
      controllerRef.current = null
    }
  }, [camera, domElement, redraw])

  // Move the pivot only when the pane asks for a new one. Null keeps the controller's own
  // pivot, so a scene rebuild leaves a panned pivot alone; the null is still recorded, so
  // the same target object returning later is applied again.
  useEffect(() => {
    if (appliedTargetRef.current === target) return
    appliedTargetRef.current = target
    if (target !== null) controllerRef.current?.setTarget(target)
  }, [target])

  // Park the orbit controls while walk mode drives the camera.
  useEffect(() => {
    controllerRef.current?.setEnabled(enabled)
  }, [enabled])

  return null
}

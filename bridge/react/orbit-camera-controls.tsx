import { useThree } from '@react-three/fiber'
import { useEffect, useRef, type RefObject } from 'react'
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
 * Calls `onUserControl` on a pointer press or a wheel turn on the canvas, and `onCameraMove`
 * whenever the controls move the camera. Returns a function that removes every listener.
 */
function listenForCameraActivity(
  controller: OrbitController,
  domElement: HTMLElement,
  callbacksRef: RefObject<{ onUserControl: () => void; requestFrame: () => void }>,
): () => void {
  const onUserControl = () => callbacksRef.current.onUserControl()
  const onCameraMove = () => callbacksRef.current.requestFrame()
  domElement.addEventListener('pointerdown', onUserControl)
  domElement.addEventListener('wheel', onUserControl, { passive: true })
  const stopRedrawing = controller.onChange(onCameraMove)
  return () => {
    domElement.removeEventListener('pointerdown', onUserControl)
    domElement.removeEventListener('wheel', onUserControl)
    stopRedrawing()
  }
}

/**
 * Moves the pivot only when the pane asks for a new one. Null keeps the controller's own
 * pivot, so a scene rebuild leaves a panned pivot alone; the null is still recorded, so
 * the same target object returning later is applied again.
 */
function useAppliedTarget(
  controllerRef: RefObject<OrbitController | null>,
  target: Vector3 | null,
): void {
  // The last pivot handed to the controller. It starts as the first target because the
  // construction already placed the pivot, and strict mode runs each effect twice on
  // mount, so comparing identity is what keeps the second run from moving the pivot.
  const appliedTargetRef = useRef(target)
  useEffect(() => {
    if (appliedTargetRef.current === target) return
    appliedTargetRef.current = target
    if (target !== null) controllerRef.current?.setTarget(target)
  }, [controllerRef, target])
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
 * next one looking where this one looked. While it is not enabled a walk moves the camera,
 * so it aims the pivot ahead of the camera when the walk ends and before it reports the
 * pivot during one (ADR-0330).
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
  const requestFrame = useRequestFrame()
  const controllerRef = useRef<OrbitController | null>(null)
  // Held in refs so a new identity of these callbacks never rebuilds the controller.
  const callbacksRef = useRef({ onLeave, onUserControl, requestFrame })
  callbacksRef.current = { onLeave, onUserControl, requestFrame }
  // The next controller starts here; each cleanup stores the pivot it held, so a camera or
  // canvas change inside one mount does not reset a panned pivot.
  const startTargetRef = useRef(initialTarget)
  // The last `enabled` handed to the controller. False means that a walk has moved the camera
  // away from the pivot.
  const appliedEnabledRef = useRef(enabled)

  // One controller per camera and canvas. The camera and the pivot are read on the way
  // out, before the controller is disposed of, so they are still the ones the user saw.
  useEffect(() => {
    const controller = createOrbitController(camera, domElement)
    controller.setTarget(startTargetRef.current)
    controller.setEnabled(appliedEnabledRef.current)
    controllerRef.current = controller
    const stopListening = listenForCameraActivity(controller, domElement, callbacksRef)
    return () => {
      stopListening()
      if (!appliedEnabledRef.current) controller.aimAhead()
      const pivot = controller.getTarget()
      startTargetRef.current = pivot
      callbacksRef.current.onLeave({ position: cameraPositionOf(camera), orbitTarget: pivot })
      controller.dispose()
      controllerRef.current = null
    }
  }, [camera, domElement])

  useAppliedTarget(controllerRef, target)

  // Park the orbit controls while walk mode drives the camera, and start them again from the
  // view the walk ended on.
  useEffect(() => {
    if (enabled && !appliedEnabledRef.current) controllerRef.current?.aimAhead()
    appliedEnabledRef.current = enabled
    controllerRef.current?.setEnabled(enabled)
  }, [enabled])

  return null
}

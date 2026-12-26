import { useCallback, useEffect, useMemo, useState } from 'react'
import { DEFAULT_TOOL, type ActiveToolValue, type ToolId } from '../tools/active-tool-context'
import { IDLE_CALIBRATION_TOOL, type CalibrationToolState } from './calibration-tool'
import { claimKeystroke, ownsKeystroke, useArmedToolKeydown } from './keyboard-guard'
import { NO_KNOWN_DISTANCE, type KnownDistance } from './known-distance'

/** Everything the calibration arming owns: the armed underlay, the two-click
 *  measurement, and the distance entered against it. */
export interface CalibrationArming {
  /** Arm the calibration tool against a specific underlay and switch the active tool to 'calibrate'. */
  startCalibration: (underlayId: string) => void
  /** Disarm the calibration tool and, while it is the active tool, return to Select. */
  stopCalibration: () => void
  /** The underlay id the calibration tool currently targets, or null when nothing is armed. */
  armedUnderlayId: string | null
  /** The two-click calibration measurement state. */
  calibrationToolState: CalibrationToolState
  setCalibrationToolState: (state: CalibrationToolState) => void
  /** The known real-world distance the user has entered for the armed calibration. */
  knownDistance: KnownDistance
  setKnownDistance: (next: KnownDistance) => void
}

/**
 * The ladder's first rung for the pointer half of a calibration: Escape abandons a
 * measurement whose first click is already down, claims the keystroke so the tool
 * stays armed, and leaves an Escape at rest to the rung that returns to select. The
 * entered known distance is untouched, so the flyout keeps what the user typed.
 *
 * useArmedToolKeydown keeps the window listener stable across renders.
 */
function useCalibrationCancel(
  tool: ToolId,
  toolState: CalibrationToolState,
  setToolState: (state: CalibrationToolState) => void,
): void {
  useArmedToolKeydown(tool === 'calibrate', (event) => {
    if (event.key !== 'Escape' || ownsKeystroke(event)) {
      return
    }
    if (toolState.phase === 'measuring') {
      claimKeystroke(event)
      setToolState(IDLE_CALIBRATION_TOOL)
    }
  })
}

export function useCalibrationArming(activeTool: ActiveToolValue): CalibrationArming {
  const [armedUnderlayId, setArmedUnderlayId] = useState<string | null>(null)
  const [calibrationToolState, setCalibrationToolState] =
    useState<CalibrationToolState>(IDLE_CALIBRATION_TOOL)
  const [knownDistance, setKnownDistance] = useState(NO_KNOWN_DISTANCE)
  const { tool, setTool } = activeTool
  useCalibrationCancel(tool, calibrationToolState, setCalibrationToolState)

  const startCalibration = useCallback(
    (underlayId: string) => {
      setArmedUnderlayId(underlayId)
      setCalibrationToolState(IDLE_CALIBRATION_TOOL)
      setTool('calibrate')
    },
    [setTool],
  )

  const stopCalibration = useCallback(() => {
    setArmedUnderlayId(null)
    if (tool === 'calibrate') {
      setTool(DEFAULT_TOOL)
    }
  }, [tool, setTool])

  // An armed underlay only means something while the calibrate tool is active, so
  // leaving the tool (the Escape ladder's second rung, or a tool chip) abandons the
  // calibration and frees the underlay flyout to arm a fresh one later. The effect
  // watches the tool string rather than the context object, which consumers rebuild
  // every render. startCalibration's setTool lands in the same batch as the arming,
  // so the effect already sees 'calibrate' and leaves that arming alone. It only
  // disarms: the user has already chosen the next tool.
  useEffect(() => {
    if (tool !== 'calibrate') {
      setArmedUnderlayId(null)
    }
  }, [tool])

  // Memoize the bundle so consumers (the provider's context-value memo) see a
  // stable reference across renders that do not change the armed underlay, the
  // measurement state, or the active tool.
  return useMemo(
    () => ({
      armedUnderlayId,
      calibrationToolState,
      setCalibrationToolState,
      knownDistance,
      setKnownDistance,
      startCalibration,
      stopCalibration,
    }),
    [armedUnderlayId, calibrationToolState, knownDistance, startCalibration, stopCalibration],
  )
}

import { useCallback, type RefObject } from 'react'
import {
  flightAimFromScene,
  flightCandidate,
  resolveGradeElevation,
  type FlightCandidate,
  type Point,
  type PorchContext,
  type SceneAim,
} from '../../../core'
import { useEditorSession } from '../../../bridge'
import { SNAP_PIXEL_TOLERANCE } from '../../plan/snap'
import { useSnapRadiusMm } from '../../plan/use-snap-radius'
import type { PorchOnFloor } from './use-selected-porch'

/** The floor and the grade of the selected porch, as the project has them now. */
export function usePorchContext(): (selected: PorchOnFloor) => PorchContext {
  const session = useEditorSession()
  return useCallback(
    ({ floor }) => ({ floor, gradeElevation: resolveGradeElevation(session.getProject().site) }),
    [session],
  )
}

/** The flight a placement on the selected porch would add for a point of the plan. */
export function usePorchStepsCandidate(): (
  selected: PorchOnFloor,
  point: Point,
) => FlightCandidate | undefined {
  const contextOf = usePorchContext()
  const snapRadiusMm = useSnapRadiusMm()
  return useCallback(
    (selected, point) =>
      flightCandidate(selected.porch, { point, snapRadiusMm, lift: 0 }, contextOf(selected)),
    [contextOf, snapRadiusMm],
  )
}

/** Where an aim of the 3D pane points in the plan, and the flight a placement there would add. */
export interface SceneCandidate {
  readonly point: Point
  readonly candidate: FlightCandidate | undefined
}

/** The flight a placement on the selected porch would add for an aim of the 3D pane. */
export function usePorchStepsSceneCandidate(): (
  selected: PorchOnFloor,
  aim: SceneAim,
) => SceneCandidate {
  const contextOf = usePorchContext()
  return useCallback(
    (selected, aim) => {
      const context = contextOf(selected)
      const { porch } = selected
      const flightAim = flightAimFromScene(aim, {
        porch,
        context,
        pixelRadius: SNAP_PIXEL_TOLERANCE,
      })
      return { point: flightAim.point, candidate: flightCandidate(porch, flightAim, context) }
    },
    [contextOf],
  )
}

/** The last aim of the 3D pane, with the plan point it handed the feedback as the candidate. */
export interface ShownSceneAim {
  readonly point: Point
  readonly aim: SceneAim
}

/**
 * The flight the ghost at a candidate point shows. While the candidate is still the point object
 * the last aim of the 3D pane handed over (the feedback keeps it by identity), that is the flight of
 * the aim, since the 3D pane snaps with a radius of its own. Otherwise it is the flight of the plan
 * at the point.
 */
export function useShownCandidate(
  lastSceneAim: RefObject<ShownSceneAim | null>,
): (selected: PorchOnFloor, point: Point) => FlightCandidate | undefined {
  const candidateAt = usePorchStepsCandidate()
  const sceneCandidateAt = usePorchStepsSceneCandidate()
  return useCallback(
    (selected, point) => {
      const scene = lastSceneAim.current
      return scene?.point === point
        ? sceneCandidateAt(selected, scene.aim).candidate
        : candidateAt(selected, point)
    },
    [lastSceneAim, candidateAt, sceneCandidateAt],
  )
}

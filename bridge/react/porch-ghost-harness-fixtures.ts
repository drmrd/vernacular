import {
  flightCandidate,
  flightGhostPrisms,
  resolveGradeElevation,
  type FlightAim,
  type PlacementGhost,
} from '../../core'
import type { HarnessScene } from './harness-fixtures'
import { PORCH_HARNESS_FIXTURES, widePorchProject } from './porch-harness-fixtures'

// Two scenes of the full-width porch fixture with a ghost of new steps: one snapped beside the
// placed flight at the middle of the front, and one floating over the lawn in front of the porch.

const SNAP_RADIUS_MM = 300
const SNAPPED_AIM: FlightAim = {
  point: { x: 1200, y: -2700 },
  snapRadiusMm: SNAP_RADIUS_MM,
  lift: 0,
}
const FLOATING_AIM: FlightAim = {
  point: { x: 3000, y: -6500 },
  snapRadiusMm: SNAP_RADIUS_MM,
  lift: 0,
}

// The aim of each ghost scene. The fixtures below are made from its keys, so the scene ids are
// written once.
const GHOST_AIMS = {
  // eslint-disable-next-line @typescript-eslint/naming-convention -- scene id is a URL query value, not a code identifier
  'porch-steps-ghost': SNAPPED_AIM,
  // eslint-disable-next-line @typescript-eslint/naming-convention -- scene id is a URL query value, not a code identifier
  'porch-steps-ghost-floating': FLOATING_AIM,
} as const satisfies Record<string, FlightAim>

type GhostScene = keyof typeof GHOST_AIMS

function ghostSceneFixtures(): Record<GhostScene, typeof PORCH_HARNESS_FIXTURES.porch> {
  const scenes = Object.keys(GHOST_AIMS) as GhostScene[]
  return Object.fromEntries(scenes.map((scene) => [scene, PORCH_HARNESS_FIXTURES.porch])) as Record<
    GhostScene,
    typeof PORCH_HARNESS_FIXTURES.porch
  >
}

/** The porch ghost harness fixtures, spread into `HARNESS_FIXTURES`: each draws the wide porch. */
export const PORCH_GHOST_HARNESS_FIXTURES = ghostSceneFixtures()

// Every harness scene, with the aim of those that draw a ghost.
const AIM_BY_SCENE: Partial<Record<HarnessScene, FlightAim>> = GHOST_AIMS

/** The placement ghost a harness scene draws in `color`, or undefined for a scene without one. */
export function harnessPlacementGhost(
  scene: HarnessScene,
  color: string,
): PlacementGhost | undefined {
  const aim = AIM_BY_SCENE[scene]
  if (aim === undefined) return undefined
  const project = widePorchProject()
  const floor = project.floors[0]!
  const porch = floor.porches![0]!
  const context = { floor, gradeElevation: resolveGradeElevation(project.site) }
  const candidate = flightCandidate(porch, aim, context)!
  return {
    prisms: flightGhostPrisms(candidate, context),
    color,
    snapped: candidate.kind === 'snapped',
  }
}

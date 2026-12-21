import type { Porch } from '../model/porch'
import type { Roof } from '../model/roof'
import type { Floor, Project } from '../model/types'
import { porchRoofBodies } from '../porch/porch-roof-bodies'
import { acceptedPorch } from '../porch/porch-rules'
import { runOnAbuttingEdge } from './abutting-edge-run-on'
import { porchRunOns } from './porch-run-on-bodies'
import { roofBody, type RoofBody } from './roof-body'
import { acceptedRoof } from './roof-rules'

/** A roof body with the world height of its host floor. */
export interface PlacedRoofBody {
  body: RoofBody
  /** World height of the host floor's finished floor, in millimeters. */
  elevation: number
  floorId: string
  /** The body's place in the pass. It helps to decide which body keeps a shared surface (ADR-0281). */
  order: number
  /** The roof or porch stored in the project that the body comes from. */
  source: Roof | Porch
  /** The roof of the porch body whose planes this body carries on; absent on every other body. */
  runOnOf?: Roof
}

/** A roof or porch of a floor with the roof it would place. */
export interface RoofCandidate {
  source: Roof | Porch
  roof: Roof
}

/** The body that the roof of a candidate places on a floor, at a given place in the pass. */
export function placedRoofBodyOf(
  { source, roof }: RoofCandidate,
  floor: Floor,
  order: number,
): PlacedRoofBody {
  return {
    body: roofBody(roof, floor),
    elevation: floor.elevation,
    floorId: floor.id,
    order,
    source,
  }
}

function acceptedCandidates(candidates: RoofCandidate[]): RoofCandidate[] {
  return candidates.flatMap(({ source, roof }) => {
    const accepted = acceptedRoof(roof)
    return accepted === undefined ? [] : [{ source, roof: accepted }]
  })
}

/**
 * One candidate for each roof body of an accepted porch. The roof of a porch with one body runs on
 * into the roofs of its floor where it can (ADR-0279); every other body ends at the wall line.
 */
function porchCandidatesJoinedTo(
  porch: Porch,
  floor: Floor,
  floorRoofBodies: readonly RoofBody[],
): RoofCandidate[] {
  const accepted = acceptedPorch(porch)
  if (accepted === undefined) return []
  const candidates = acceptedCandidates(
    porchRoofBodies(accepted).map((roof) => ({ source: porch, roof })),
  )
  const runsOn = candidates.length === 1
  return candidates.map(({ source, roof }) => ({
    source,
    roof: runsOn ? runOnAbuttingEdge(roofBody(roof, floor), floorRoofBodies) : roof,
  }))
}

/**
 * The bodies of a porch and then their run-on bodies. A body that runs on itself no longer ends at
 * the wall line, so it has no run-on body (ADR-0281).
 */
function placedPorchBodies(
  porch: Porch,
  floor: Floor,
  placedBefore: { count: number; floorRoofs: readonly PlacedRoofBody[] },
): PlacedRoofBody[] {
  const { count, floorRoofs } = placedBefore
  const bodies = porchCandidatesJoinedTo(
    porch,
    floor,
    floorRoofs.map(({ body }) => body),
  ).map((candidate) => placedRoofBodyOf(candidate, floor, count))
  return [...bodies, ...porchRunOns(porch, bodies, floorRoofs)].map((placed, index) => ({
    ...placed,
    order: count + index,
  }))
}

/**
 * Every roof body of the project in pass order: in the order of the floor list, then the roofs of a floor, then its
 * porches, each with all its bodies and then their run-on bodies. A roof or porch that the rules reject is skipped,
 * and a clockwise roof is wound first. A porch roof of one body that stands above the eave of a roof of its floor runs
 * on into that roof.
 */
export function placedRoofBodies(project: Pick<Project, 'floors'>): PlacedRoofBody[] {
  const placed: PlacedRoofBody[] = []
  for (const floor of project.floors) {
    const floorRoofs = acceptedCandidates(
      (floor.roofs ?? []).map((roof) => ({ source: roof, roof })),
    ).map((candidate, index) => placedRoofBodyOf(candidate, floor, placed.length + index))
    placed.push(...floorRoofs)
    for (const porch of floor.porches ?? []) {
      placed.push(...placedPorchBodies(porch, floor, { count: placed.length, floorRoofs }))
    }
  }
  return placed
}

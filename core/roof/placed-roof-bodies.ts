import type { Porch } from '../model/porch'
import type { Roof } from '../model/roof'
import type { Floor, Project } from '../model/types'
import { porchRoofBodies } from '../porch/porch-roof-bodies'
import { acceptedPorch } from '../porch/porch-rules'
import { runOnAbuttingEdge } from './abutting-edge-run-on'
import { roofBody, type RoofBody } from './roof-body'
import { acceptedRoof } from './roof-rules'

/** A roof body with the world height of its host floor. */
export interface PlacedRoofBody {
  body: RoofBody
  /** World height of the host floor's finished floor, in millimeters. */
  elevation: number
  floorId: string
  /** The body's place in the pass. Where two bodies share a surface, the lower order keeps it. */
  order: number
  /** The roof or porch stored in the project that the body comes from. */
  source: Roof | Porch
}

/** A roof or porch of a floor with the roof it would place. */
export interface RoofCandidate {
  source: Roof | Porch
  roof: Roof
}

function placedBody(
  { source, body }: { source: Roof | Porch; body: RoofBody },
  floor: Floor,
  order: number,
): PlacedRoofBody {
  return { body, elevation: floor.elevation, floorId: floor.id, order, source }
}

/** The body that the roof of a candidate places on a floor, at a given place in the pass. */
export function placedRoofBodyOf(
  { source, roof }: RoofCandidate,
  floor: Floor,
  order: number,
): PlacedRoofBody {
  return placedBody({ source, body: roofBody(roof, floor) }, floor, order)
}

function acceptedCandidates(candidates: RoofCandidate[]): RoofCandidate[] {
  return candidates.flatMap(({ source, roof }) => {
    const accepted = acceptedRoof(roof)
    return accepted === undefined ? [] : [{ source, roof: accepted }]
  })
}

/**
 * One candidate for each roof body of an accepted porch. The roof of a porch with one body runs on
 * into the roofs of its floor; several bodies join each other and end at the wall line (ADR-0281).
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
 * Every roof body of the project in pass order: in the order of the floor list, then the roofs of a floor, then its
 * porches, each with all its bodies. A roof or porch that the rules reject is skipped, and a clockwise roof is wound
 * first. A porch roof of one body that stands above the eave of a roof of its floor runs on into that roof.
 */
export function placedRoofBodies(project: Pick<Project, 'floors'>): PlacedRoofBody[] {
  const placed: PlacedRoofBody[] = []
  for (const floor of project.floors) {
    const floorRoofs = acceptedCandidates(
      (floor.roofs ?? []).map((roof) => ({ source: roof, roof })),
    ).map(({ source, roof }) => ({ source, body: roofBody(roof, floor) }))
    for (const floorRoof of floorRoofs) {
      placed.push(placedBody(floorRoof, floor, placed.length))
    }
    const floorRoofBodies = floorRoofs.map(({ body }) => body)
    const porchCandidates = (floor.porches ?? []).flatMap((porch) =>
      porchCandidatesJoinedTo(porch, floor, floorRoofBodies),
    )
    for (const candidate of porchCandidates) {
      placed.push(placedRoofBodyOf(candidate, floor, placed.length))
    }
  }
  return placed
}

import { planBoundsOf, planBoundsOverlap, type PlanBounds } from '../geometry/plan-bounds'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { floorAboveOf } from '../model/floor-above'
import type { Porch } from '../model/porch'
import type { Roof, RoofBreak, RoofEdge, RoofProfile } from '../model/roof'
import type { Floor, Project } from '../model/types'
import { placedRoofBodies, type PlacedRoofBody } from '../roof/placed-roof-bodies'
import { roofFootprint } from '../roof/roof-body'
import type { JoinedRoofBodies } from './roof-scene-node'

/** What a joined roof node reads from a body whose footprint box overlaps its own. */
export interface OverlappingBody {
  /** The roof the body places, which the joined roof pass reads. */
  roof: Roof
  /** Whether the body comes before the roof in the pass, and so keeps a shared surface. */
  precedes: boolean
  elevation: number
  plateHeight: number
}

export type FootprintBounds = ReadonlyMap<PlacedRoofBody, PlanBounds | null>

export function footprintBoundsByBody(bodies: readonly PlacedRoofBody[]): FootprintBounds {
  return new Map(bodies.map((body) => [body, planBoundsOf(roofFootprint(body.body.roof))]))
}

const IRRELEVANT = 'irrelevant'

type Comparison<Type> = ((first: Type, second: Type) => boolean) | typeof IRRELEVANT

/**
 * One comparison for each field of a type, or `IRRELEVANT` for a field that does not reach the
 * shape of the placed roof. Each table is checked with `satisfies Record<keyof Type, ...>`, so a
 * deleted comparison and a new field are both compile errors. The plate height reaches a body
 * through `OverlappingBody`.
 */
function sameByTable<Type>(
  table: Readonly<Record<keyof Type, Comparison<Type>>>,
  first: Type,
  second: Type,
): boolean {
  return (Object.values(table) as Comparison<Type>[]).every(
    (comparison) => comparison === IRRELEVANT || comparison(first, second),
  )
}

const ROOF_EDGE_COMPARISONS = {
  id: (first, second) => first.id === second.id,
  kind: (first, second) => first.kind === second.kind,
  start: (first, second) => first.start.x === second.start.x && first.start.y === second.start.y,
} satisfies Record<keyof RoofEdge, Comparison<RoofEdge>>

const ROOF_BREAK_COMPARISONS = {
  height: (first, second) => first.height === second.height,
  pitchAbove: (first, second) => first.pitchAbove === second.pitchAbove,
} satisfies Record<keyof RoofBreak, Comparison<RoofBreak>>

const ROOF_PROFILE_COMPARISONS = {
  breaks: (first, second) =>
    first.breaks.length === second.breaks.length &&
    first.breaks.every((roofBreak, index) => sameRoofBreak(roofBreak, second.breaks[index])),
} satisfies Record<keyof RoofProfile, Comparison<RoofProfile>>

const ROOF_COMPARISONS = {
  id: (first, second) => first.id === second.id,
  pitch: (first, second) => first.pitch === second.pitch,
  overhang: (first, second) => first.overhang === second.overhang,
  rakeOverhang: (first, second) => first.rakeOverhang === second.rakeOverhang,
  profile: (first, second) => sameRoofProfile(first.profile, second.profile),
  outline: (first, second) =>
    first.outline.length === second.outline.length &&
    first.outline.every((edge, index) => sameRoofEdge(edge, second.outline[index])),
  name: IRRELEVANT,
  extensions: IRRELEVANT,
  plateHeight: IRRELEVANT,
} satisfies Record<keyof Roof, Comparison<Roof>>

function sameRoofEdge(first: RoofEdge, second: RoofEdge | undefined): boolean {
  return second !== undefined && sameByTable(ROOF_EDGE_COMPARISONS, first, second)
}

function sameRoofBreak(first: RoofBreak, second: RoofBreak | undefined): boolean {
  return second !== undefined && sameByTable(ROOF_BREAK_COMPARISONS, first, second)
}

function sameRoofProfile(first: RoofProfile | undefined, second: RoofProfile | undefined): boolean {
  if (first === undefined || second === undefined) return first === second
  return sameByTable(ROOF_PROFILE_COMPARISONS, first, second)
}

function sameRoofShape(first: Roof, second: Roof): boolean {
  return sameByTable(ROOF_COMPARISONS, first, second)
}

function sameOverlappingBody(first: OverlappingBody, second: OverlappingBody | undefined): boolean {
  return (
    second !== undefined &&
    (first.roof === second.roof || sameRoofShape(first.roof, second.roof)) &&
    first.precedes === second.precedes &&
    first.elevation === second.elevation &&
    first.plateHeight === second.plateHeight
  )
}

export function sameOverlapping(
  first: readonly OverlappingBody[],
  second: readonly OverlappingBody[],
): boolean {
  return (
    first.length === second.length &&
    first.every((body, index) => sameOverlappingBody(body, second[index]))
  )
}

/**
 * The bodies, other than the placed one, that can touch it: those whose footprint box overlaps its
 * own once the own box is widened by the length tolerance. The one test behind the bodies a roof
 * is joined with and the bodies a cached node is reused against.
 */
function bodiesNearBody(
  placed: PlacedRoofBody,
  bodies: readonly PlacedRoofBody[],
  footprintBounds: FootprintBounds,
): PlacedRoofBody[] {
  const ownBounds = footprintBounds.get(placed) ?? null
  if (ownBounds === null) return []
  const reach: PlanBounds = {
    min: { x: ownBounds.min.x - LENGTH_TOLERANCE_MM, y: ownBounds.min.y - LENGTH_TOLERANCE_MM },
    max: { x: ownBounds.max.x + LENGTH_TOLERANCE_MM, y: ownBounds.max.y + LENGTH_TOLERANCE_MM },
  }
  return bodies.filter((other) => {
    const otherBounds = footprintBounds.get(other) ?? null
    return other !== placed && otherBounds !== null && planBoundsOverlap(reach, otherBounds)
  })
}

export function overlappingBodiesOf(
  joined: JoinedRoofBodies | undefined,
  footprintBounds: FootprintBounds,
): OverlappingBody[] {
  if (joined === undefined) return []
  return bodiesNearBody(joined.placed, joined.others, footprintBounds).map((other) => ({
    roof: other.body.roof,
    precedes: other.order < joined.placed.order,
    elevation: other.elevation,
    plateHeight: other.body.plateHeight,
  }))
}

/**
 * The placed body of a stored roof or porch and the bodies near it. Undefined for a source that
 * the rules reject, which has no placed body.
 */
export function joinedBodiesOf(
  bodies: readonly PlacedRoofBody[],
  source: Roof | Porch,
  footprintBounds: FootprintBounds,
): JoinedRoofBodies | undefined {
  const placed = bodies.find((body) => body.source === source)
  if (placed === undefined) return undefined
  return { placed, others: bodiesNearBody(placed, bodies, footprintBounds) }
}

/** The placed roof bodies of a project with their footprint boxes, computed once per derivation. */
export interface PlacedBodiesOfProject {
  floors: readonly Floor[]
  bodies: readonly PlacedRoofBody[]
  footprintBounds: FootprintBounds
}

export function placedBodiesOfProject(project: Project): PlacedBodiesOfProject {
  const bodies = placedRoofBodies(project)
  return { floors: project.floors, bodies, footprintBounds: footprintBoundsByBody(bodies) }
}

/** What a roof node reads from the rest of the project, besides its own floor. */
export interface RoofSurroundings {
  floorAboveId: string | undefined
  joined: JoinedRoofBodies | undefined
  overlapping: OverlappingBody[]
}

/** The floor above, the joined bodies, and the overlapping bodies of a stored roof or porch. */
export function roofSurroundingsOf(
  among: PlacedBodiesOfProject,
  floor: Floor,
  source: Roof | Porch,
): RoofSurroundings {
  const joined = joinedBodiesOf(among.bodies, source, among.footprintBounds)
  return {
    floorAboveId: floorAboveOf(among.floors, floor),
    joined,
    overlapping: overlappingBodiesOf(joined, among.footprintBounds),
  }
}

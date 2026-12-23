import {
  expandBounds,
  planBoundsOf,
  planBoundsOverlap,
  type PlanBounds,
} from '../geometry/plan-bounds'
import type { DerivationContext } from '../elements/element-kind'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { floorAboveOf } from '../model/floor-above'
import type { Porch } from '../model/porch'
import type { Roof, RoofBreak, RoofEdge, RoofGutter, RoofProfile } from '../model/roof'
import type { Floor, Project } from '../model/types'
import { joinedBodySetsOfPass, type JoinedBodySets } from '../roof/joined-body-set'
import { placedRoofBodies, type PlacedRoofBody } from '../roof/placed-roof-bodies'
import { roofFootprint } from '../roof/roof-body'
import type { JoinedRoofBodies } from './roof-scene-node'

/** What a joined roof node reads from a body whose footprint box overlaps its own. */
export interface OverlappingBody {
  /** The roof the body places, which the joined roof pass reads. */
  roof: Roof
  /** Whether the body comes before the roof in the pass, which helps to decide who keeps a shared surface. */
  precedes: boolean
  elevation: number
  plateHeight: number
}

type FootprintBounds = ReadonlyMap<PlacedRoofBody, PlanBounds | null>

function footprintBoundsByBody(bodies: readonly PlacedRoofBody[]): FootprintBounds {
  return new Map(bodies.map((body) => [body, planBoundsOf(roofFootprint(body.body.roof))]))
}

/** The roof bodies of one pass, with what is derived once for all of them. */
export interface PlacedBodies {
  bodies: readonly PlacedRoofBody[]
  footprintBounds: FootprintBounds
  joinedSets: JoinedBodySets
}

export function placedBodiesOfPass(bodies: readonly PlacedRoofBody[]): PlacedBodies {
  return {
    bodies,
    footprintBounds: footprintBoundsByBody(bodies),
    joinedSets: joinedBodySetsOfPass(),
  }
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

const ROOF_GUTTER_COMPARISONS = {
  kind: (first, second) => first.kind === second.kind,
  width: (first, second) => first.width === second.width,
  depth: (first, second) => first.depth === second.depth,
  liner: (first, second) => first.liner === second.liner,
} satisfies Record<keyof RoofGutter, Comparison<RoofGutter>>

const ROOF_EDGE_COMPARISONS = {
  id: (first, second) => first.id === second.id,
  kind: (first, second) => first.kind === second.kind,
  start: (first, second) => first.start.x === second.start.x && first.start.y === second.start.y,
  gutter: (first, second) => sameRoofGutter(first.gutter, second.gutter),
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

/** Whether two gutters agree in every field, or neither is there. */
export function sameRoofGutter(
  first: RoofGutter | undefined,
  second: RoofGutter | undefined,
): boolean {
  if (first === undefined || second === undefined) return first === second
  return sameByTable(ROOF_GUTTER_COMPARISONS, first, second)
}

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
  { bodies, footprintBounds }: PlacedBodies,
): PlacedRoofBody[] {
  const ownBounds = footprintBounds.get(placed) ?? null
  if (ownBounds === null) return []
  const reach = expandBounds(ownBounds, LENGTH_TOLERANCE_MM)
  return bodies.filter((other) => {
    const otherBounds = footprintBounds.get(other) ?? null
    return other !== placed && otherBounds !== null && planBoundsOverlap(reach, otherBounds)
  })
}

/** What the node reads from each body that its roof is joined with. */
function overlappingBodiesOf(joined: JoinedRoofBodies | undefined): OverlappingBody[] {
  if (joined === undefined) return []
  return joined.others.map((other) => ({
    roof: other.body.roof,
    precedes: other.order < joined.placed.order,
    elevation: other.elevation,
    plateHeight: other.body.plateHeight,
  }))
}

/**
 * Every placed body of a stored roof or porch in pass order, each with the bodies near it. A porch
 * with inside corners has several, and a source that the rules reject has none.
 */
export function joinedBodiesOfEach(among: PlacedBodies, source: Roof | Porch): JoinedRoofBodies[] {
  return among.bodies
    .filter((body) => body.source === source)
    .map((placed) => {
      const others = bodiesNearBody(placed, among)
      return { placed, others, sharedSet: () => among.joinedSets([placed, ...others]) }
    })
}

/**
 * The first placed body of a stored roof or porch, the only one of a roof, and the bodies near it.
 * Undefined for a source that the rules reject, which has no placed body.
 */
export function joinedBodiesOf(
  among: PlacedBodies,
  source: Roof | Porch,
): JoinedRoofBodies | undefined {
  return joinedBodiesOfEach(among, source)[0]
}

/** The placed roof bodies of a project, computed once per derivation. */
export interface PlacedBodiesOfProject extends PlacedBodies {
  floors: readonly Floor[]
}

export function placedBodiesOfProject(project: Project): PlacedBodiesOfProject {
  return { floors: project.floors, ...placedBodiesOfPass(placedRoofBodies(project)) }
}

/**
 * The placed bodies of a project, kept while the project keeps the same floors array, which is all
 * they are read from. One is kept at a time, so the projects of the undo history hold none.
 */
export function createPlacedBodiesDeriver(): (project: Project) => PlacedBodiesOfProject {
  let kept: PlacedBodiesOfProject | undefined
  return (project) => {
    if (kept?.floors !== project.floors) kept = placedBodiesOfProject(project)
    return kept
  }
}

/** The placed bodies the scene graph shares between its kinds, or new ones for a context built by hand. */
export function placedBodiesOfContext(
  project: Project,
  context: DerivationContext,
): PlacedBodiesOfProject {
  return context.placedBodies ?? placedBodiesOfProject(project)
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
  const joined = joinedBodiesOf(among, source)
  return {
    floorAboveId: floorAboveOf(among.floors, floor),
    joined,
    overlapping: overlappingBodiesOf(joined),
  }
}

/** What a porch node reads from the rest of the project, with one joined entry for each roof body. */
export interface PorchRoofSurroundings {
  floorAboveId: string | undefined
  joined: JoinedRoofBodies[]
  overlapping: OverlappingBody[]
}

export function porchRoofSurroundingsOf(
  among: PlacedBodiesOfProject,
  floor: Floor,
  porch: Porch,
): PorchRoofSurroundings {
  const joined = joinedBodiesOfEach(among, porch)
  return {
    floorAboveId: floorAboveOf(among.floors, floor),
    joined,
    overlapping: joined.flatMap(overlappingBodiesOf),
  }
}

import { distance } from '../geometry/point'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { dot, leftNormal, negate, subtract } from '../geometry/vector'
import type { Point } from '../model/types'
import type { RoofEdge, RoofEdgeKind } from '../model/roof'

export type RoofForm = 'hip' | 'gable' | 'shed'

const FOUR_EDGES = 4
const OPPOSITE_OFFSET = 2
const PAIR_COUNT = 2
const EAVES_WITH_A_JOINED_END = 3
const NO_JOINED_ENDS: ReadonlySet<string> = new Set()
const FORMS_IN_ORDER: readonly RoofForm[] = ['hip', 'gable', 'shed']

/**
 * The sides of a roof that run into another roof, which set the ridge of a gable form, and those of
 * them that join it, where a gable form leaves an eave.
 */
export interface RoofEnds {
  readonly runningIn: ReadonlySet<string>
  readonly joined: ReadonlySet<string>
}

export const NO_ROOF_ENDS: RoofEnds = { runningIn: NO_JOINED_ENDS, joined: NO_JOINED_ENDS }

interface Segment {
  start: Point
  end: Point
}

function countOf(outline: readonly RoofEdge[], kind: RoofEdgeKind): number {
  return outline.filter((edge) => edge.kind === kind).length
}

function hasOppositeEaves(outline: readonly RoofEdge[]): boolean {
  if (outline.length !== FOUR_EDGES || countOf(outline, 'eave') !== 2) return false
  return (outline[0]?.kind === 'eave') === (outline[OPPOSITE_OFFSET]?.kind === 'eave')
}

/** Whether all edges are eaves but one gable, and the edge opposite the gable is a joined end. */
function hasGableOppositeJoinedEnd(
  outline: readonly RoofEdge[],
  joinedEnds: ReadonlySet<string>,
): boolean {
  if (outline.length !== FOUR_EDGES || countOf(outline, 'eave') !== EAVES_WITH_A_JOINED_END) {
    return false
  }
  return outline.some(
    (edge, index) =>
      joinedEnds.has(edge.id) && outline[(index + OPPOSITE_OFFSET) % FOUR_EDGES]?.kind === 'gable',
  )
}

/**
 * The form the edges that are not abutting spell, or 'mixed' when they spell none. A gable form
 * may have an eave in place of a gable on a joined end.
 */
export function roofFormOf(
  outline: readonly RoofEdge[],
  joinedEnds: ReadonlySet<string> = NO_JOINED_ENDS,
): RoofForm | 'mixed' {
  const eaves = countOf(outline, 'eave')
  if (eaves === 0) return 'mixed'
  if (eaves === 1) return 'shed'
  if (hasOppositeEaves(outline) || hasGableOppositeJoinedEnd(outline, joinedEnds)) return 'gable'
  if (eaves === outline.length - countOf(outline, 'abutting')) return 'hip'
  return 'mixed'
}

function segmentsOf(outline: readonly RoofEdge[]): Segment[] {
  return outline.map((edge, index) => ({
    start: edge.start,
    end: outline[(index + 1) % outline.length]?.start ?? edge.start,
  }))
}

function edgeLength(segment: Segment): number {
  return distance(segment.start, segment.end)
}

function kindsByIndex(
  outline: readonly RoofEdge[],
  kindAt: (edge: RoofEdge, index: number) => RoofEdgeKind,
): Record<string, RoofEdgeKind> {
  return Object.fromEntries(outline.map((edge, index) => [edge.id, kindAt(edge, index)]))
}

function kindsOfFreeEdges(
  outline: readonly RoofEdge[],
  kindAt: (index: number, edge: RoofEdge) => RoofEdgeKind,
): Record<string, RoofEdgeKind> {
  return kindsByIndex(outline, (edge, index) =>
    edge.kind === 'abutting' ? 'abutting' : kindAt(index, edge),
  )
}

function lineDistance(point: Point, line: Segment): number {
  return Math.abs(dot(leftNormal(line.start, line.end), subtract(point, line.start)))
}

function spanOfPair(segments: readonly Segment[], first: number): number {
  const near = segments[first]
  const far = segments[first + OPPOSITE_OFFSET]
  if (!near || !far) return 0
  return Math.max(
    lineDistance(near.start, far),
    lineDistance(near.end, far),
    lineDistance(far.start, near),
    lineDistance(far.end, near),
  )
}

function freeOppositePairs(outline: readonly RoofEdge[]): number[] {
  if (outline.length !== FOUR_EDGES) return []
  return [0, 1].filter(
    (first) =>
      outline[first]?.kind !== 'abutting' && outline[first + OPPOSITE_OFFSET]?.kind !== 'abutting',
  )
}

function pairOf(index: number): number {
  return index % PAIR_COUNT
}

function hasOneEndRunningIn(
  outline: readonly RoofEdge[],
  pair: number,
  { runningIn }: RoofEnds,
): boolean {
  const ends = outline.filter((edge, index) => pairOf(index) === pair && runningIn.has(edge.id))
  return ends.length === 1
}

/**
 * The pair of opposite edges that takes the eaves, of the pairs with no abutting edge. When both
 * pairs are free and only one has exactly one end that runs into another roof, the other pair takes
 * them; otherwise the pair with the shorter span does.
 */
function gableEavePair(outline: readonly RoofEdge[], ends: RoofEnds): number {
  const pairs = freeOppositePairs(outline)
  if (pairs.length === 0) {
    throw new Error('A gable roof needs two opposite edges that are not abutting')
  }
  const otherPairs = pairs.filter((pair) => !hasOneEndRunningIn(outline, pair, ends))
  const candidates = otherPairs.length === 0 ? pairs : otherPairs
  const segments = segmentsOf(outline)
  return candidates.reduce((best, pair) =>
    spanOfPair(segments, pair) < spanOfPair(segments, best) - LENGTH_TOLERANCE_MM ? pair : best,
  )
}

function gableKindsWithEavesOn(
  outline: readonly RoofEdge[],
  eavePair: number,
  joinedEnds: ReadonlySet<string>,
): Record<string, RoofEdgeKind> {
  return kindsOfFreeEdges(outline, (index, edge) =>
    pairOf(index) === eavePair || joinedEnds.has(edge.id) ? 'eave' : 'gable',
  )
}

/** The gable form with its ridge as the outline has it, and an eave on each joined end. */
export function gableKindsOnTheRidge(
  outline: readonly RoofEdge[],
  joinedEnds: ReadonlySet<string>,
): Record<string, RoofEdgeKind> {
  const eavePair = pairOf(outline.findIndex((edge) => edge.kind === 'gable') + 1)
  return gableKindsWithEavesOn(outline, eavePair, joinedEnds)
}

function gableKinds(outline: readonly RoofEdge[], ends: RoofEnds): Record<string, RoofEdgeKind> {
  if (outline.length !== FOUR_EDGES) throw new Error('A gable roof needs an outline of four edges')
  return gableKindsWithEavesOn(outline, gableEavePair(outline, ends), ends.joined)
}

function sumOf(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0)
}

function outwardNormal(segment: Segment): Point {
  return negate(leftNormal(segment.start, segment.end))
}

/** The normals of the abutting edges away from the roof, each scaled by its edge length, added. */
function abutmentNormalSum(outline: readonly RoofEdge[], segments: readonly Segment[]): Point {
  const scaledNormals = segments
    .filter((_, index) => outline[index]?.kind === 'abutting')
    .map((segment) => {
      const normal = outwardNormal(segment)
      const length = edgeLength(segment)
      return { x: normal.x * length, y: normal.y * length }
    })
  return {
    x: sumOf(scaledNormals.map((normal) => normal.x)),
    y: sumOf(scaledNormals.map((normal) => normal.y)),
  }
}

function shedEaveIndex(outline: readonly RoofEdge[]): number {
  const segments = segmentsOf(outline)
  const abutmentNormals = abutmentNormalSum(outline, segments)
  const candidates = segments
    .map((segment, index) => ({
      index,
      length: edgeLength(segment),
      towardAbutment: dot(outwardNormal(segment), abutmentNormals),
    }))
    .filter((candidate) => outline[candidate.index]?.kind !== 'abutting')
  const lowest = Math.min(...candidates.map((candidate) => candidate.towardAbutment))
  return candidates
    .filter((candidate) => candidate.towardAbutment <= lowest + LENGTH_TOLERANCE_MM)
    .reduce((best, candidate) =>
      candidate.length > best.length + LENGTH_TOLERANCE_MM ? candidate : best,
    ).index
}

/**
 * The edge kinds that give the outline this form, naming every edge. An abutting edge keeps its
 * kind. A gable form runs its ridge toward a roof that it runs into, and leaves an eave on each
 * joined end.
 */
export function edgeKindsForForm(
  outline: readonly RoofEdge[],
  form: RoofForm,
  ends: RoofEnds = NO_ROOF_ENDS,
): Record<string, RoofEdgeKind> {
  if (form === 'gable') return gableKinds(outline, ends)
  if (form === 'shed') {
    const eaveIndex = shedEaveIndex(outline)
    return kindsOfFreeEdges(outline, (index) => (index === eaveIndex ? 'eave' : 'gable'))
  }
  return kindsOfFreeEdges(outline, () => 'eave')
}

function readsAsItself(outline: readonly RoofEdge[], form: RoofForm, ends: RoofEnds): boolean {
  if (form === 'gable' && freeOppositePairs(outline).length === 0) return false
  const kinds = edgeKindsForForm(outline, form, ends)
  const formed = outline.map((edge) => ({ ...edge, kind: kinds[edge.id] ?? edge.kind }))
  return roofFormOf(formed, ends.joined) === form
}

/** The forms this outline can take without a change to an abutting edge. */
export function roofFormsFor(
  outline: readonly RoofEdge[],
  ends: RoofEnds = NO_ROOF_ENDS,
): RoofForm[] {
  return FORMS_IN_ORDER.filter((form) => readsAsItself(outline, form, ends))
}

function nextFreeIndex(outline: readonly RoofEdge[], from: number): number {
  const following = outline.map((_, offset) => (from + offset + 1) % outline.length)
  return following.find((index) => outline[index]?.kind !== 'abutting') ?? from
}

/**
 * The edge kinds after 'Turn ridge'. A gable roof swaps its eaves and gables but keeps an eave on
 * each joined end. A shed roof moves its eave to the next edge that is not abutting. Any other roof
 * is returned unchanged, and so is a gable roof whose turn would leave no gable.
 */
export function edgeKindsWithRidgeTurned(
  outline: readonly RoofEdge[],
  joinedEnds: ReadonlySet<string> = NO_JOINED_ENDS,
): Record<string, RoofEdgeKind> {
  const form = roofFormOf(outline, joinedEnds)
  if (form === 'gable' && countOf(outline, 'abutting') === 0) {
    const eavePair = pairOf(outline.findIndex((edge) => edge.kind === 'gable'))
    const turnedKinds = gableKindsWithEavesOn(outline, eavePair, joinedEnds)
    if (Object.values(turnedKinds).includes('gable')) return turnedKinds
  }
  if (form === 'shed') {
    const eaveIndex = nextFreeIndex(
      outline,
      outline.findIndex((edge) => edge.kind === 'eave'),
    )
    return kindsOfFreeEdges(outline, (index) => (index === eaveIndex ? 'eave' : 'gable'))
  }
  return kindsByIndex(outline, (edge) => edge.kind)
}

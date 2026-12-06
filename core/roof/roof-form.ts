import { distance } from '../geometry/point'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { dot, leftNormal, negate, subtract } from '../geometry/vector'
import type { Point } from '../model/types'
import type { RoofEdge, RoofEdgeKind } from '../model/roof'

export type RoofForm = 'hip' | 'gable' | 'shed'

const FOUR_EDGES = 4
const OPPOSITE_OFFSET = 2
const PAIR_COUNT = 2
const FORMS_IN_ORDER: readonly RoofForm[] = ['hip', 'gable', 'shed']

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

/** The form the edges that are not abutting spell, or 'mixed' when they spell none. */
export function roofFormOf(outline: readonly RoofEdge[]): RoofForm | 'mixed' {
  const eaves = countOf(outline, 'eave')
  if (eaves === 0) return 'mixed'
  if (eaves === 1) return 'shed'
  if (hasOppositeEaves(outline)) return 'gable'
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
  kindAt: (index: number) => RoofEdgeKind,
): Record<string, RoofEdgeKind> {
  return kindsByIndex(outline, (edge, index) =>
    edge.kind === 'abutting' ? 'abutting' : kindAt(index),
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

function gableEavePair(outline: readonly RoofEdge[]): number {
  const pairs = freeOppositePairs(outline)
  if (pairs.length === 0) {
    throw new Error('A gable roof needs two opposite edges that are not abutting')
  }
  const segments = segmentsOf(outline)
  return pairs.reduce((best, pair) =>
    spanOfPair(segments, pair) < spanOfPair(segments, best) - LENGTH_TOLERANCE_MM ? pair : best,
  )
}

function pairOf(index: number): number {
  return index % PAIR_COUNT
}

function gableKinds(outline: readonly RoofEdge[]): Record<string, RoofEdgeKind> {
  if (outline.length !== FOUR_EDGES) throw new Error('A gable roof needs an outline of four edges')
  const eavePair = gableEavePair(outline)
  return kindsOfFreeEdges(outline, (index) => (pairOf(index) === eavePair ? 'eave' : 'gable'))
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
 * kind.
 */
export function edgeKindsForForm(
  outline: readonly RoofEdge[],
  form: RoofForm,
): Record<string, RoofEdgeKind> {
  if (form === 'gable') return gableKinds(outline)
  if (form === 'shed') {
    const eaveIndex = shedEaveIndex(outline)
    return kindsOfFreeEdges(outline, (index) => (index === eaveIndex ? 'eave' : 'gable'))
  }
  return kindsOfFreeEdges(outline, () => 'eave')
}

function readsAsItself(outline: readonly RoofEdge[], form: RoofForm): boolean {
  if (form === 'gable' && freeOppositePairs(outline).length === 0) return false
  const kinds = edgeKindsForForm(outline, form)
  return (
    roofFormOf(outline.map((edge) => ({ ...edge, kind: kinds[edge.id] ?? edge.kind }))) === form
  )
}

/** The forms this outline can take without a change to an abutting edge. */
export function roofFormsFor(outline: readonly RoofEdge[]): RoofForm[] {
  return FORMS_IN_ORDER.filter((form) => readsAsItself(outline, form))
}

function nextFreeIndex(outline: readonly RoofEdge[], from: number): number {
  const following = outline.map((_, offset) => (from + offset + 1) % outline.length)
  return following.find((index) => outline[index]?.kind !== 'abutting') ?? from
}

/**
 * The edge kinds after 'Turn ridge': a gable roof swaps its eaves and gables, a shed roof moves
 * its eave to the next edge that is not abutting, and any other roof is returned unchanged.
 */
export function edgeKindsWithRidgeTurned(
  outline: readonly RoofEdge[],
): Record<string, RoofEdgeKind> {
  const form = roofFormOf(outline)
  if (form === 'gable' && countOf(outline, 'abutting') === 0) {
    return kindsByIndex(outline, (edge) => (edge.kind === 'eave' ? 'gable' : 'eave'))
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

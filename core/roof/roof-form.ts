import { subtract } from '../geometry/vector'
import type { Point } from '../model/types'
import type { RoofEdge, RoofEdgeKind } from '../model/roof'

export type RoofForm = 'hip' | 'gable' | 'shed'

const FOUR_EDGES = 4
const ORIGIN: Point = { x: 0, y: 0 }

function countOf(outline: readonly RoofEdge[], kind: RoofEdgeKind): number {
  return outline.filter((edge) => edge.kind === kind).length
}

function isGableForm(outline: readonly RoofEdge[]): boolean {
  if (outline.length !== FOUR_EDGES) return false
  const [first, second, third, fourth] = outline.map((edge) => edge.kind)
  return (
    first === third && second === fourth && first !== second && countOf(outline, 'abutting') === 0
  )
}

/** The form the edge kinds spell, or 'mixed' when they spell none. */
export function roofFormOf(outline: readonly RoofEdge[]): RoofForm | 'mixed' {
  if (countOf(outline, 'eave') === outline.length) return 'hip'
  if (isGableForm(outline)) return 'gable'
  if (countOf(outline, 'eave') === 1 && countOf(outline, 'gable') === outline.length - 1) {
    return 'shed'
  }
  return 'mixed'
}

/** The forms this outline can take. */
export function roofFormsFor(outline: readonly RoofEdge[]): RoofForm[] {
  return outline.length === FOUR_EDGES ? ['hip', 'gable', 'shed'] : ['hip', 'shed']
}

function edgeLength(outline: readonly RoofEdge[], index: number): number {
  const start = outline[index]?.start ?? ORIGIN
  const end = outline[(index + 1) % outline.length]?.start ?? ORIGIN
  const offset = subtract(end, start)
  return Math.hypot(offset.x, offset.y)
}

function kindsByIndex(
  outline: readonly RoofEdge[],
  kindAt: (index: number) => RoofEdgeKind,
): Record<string, RoofEdgeKind> {
  return Object.fromEntries(outline.map((edge, index) => [edge.id, kindAt(index)]))
}

function gableKinds(outline: readonly RoofEdge[]): Record<string, RoofEdgeKind> {
  if (outline.length !== FOUR_EDGES) throw new Error('A gable roof needs an outline of four edges')
  const eaveParity = edgeLength(outline, 0) >= edgeLength(outline, 1) ? 0 : 1
  return kindsByIndex(outline, (index) => (index % 2 === eaveParity ? 'eave' : 'gable'))
}

/** The edge kinds that give the outline this form, naming every edge. */
export function edgeKindsForForm(
  outline: readonly RoofEdge[],
  form: RoofForm,
): Record<string, RoofEdgeKind> {
  if (form === 'gable') return gableKinds(outline)
  if (form === 'shed') return kindsByIndex(outline, (index) => (index === 0 ? 'eave' : 'gable'))
  return kindsByIndex(outline, () => 'eave')
}

/** The edge kinds with the ridge turned a quarter: the eaves and gables swap, or the eave moves on. */
export function edgeKindsWithRidgeTurned(
  outline: readonly RoofEdge[],
): Record<string, RoofEdgeKind> {
  const form = roofFormOf(outline)
  const kinds = kindsByIndex(outline, (index) => outline[index]?.kind ?? 'eave')
  if (form === 'gable') {
    return kindsByIndex(outline, (index) => (outline[index]?.kind === 'eave' ? 'gable' : 'eave'))
  }
  if (form === 'shed') {
    const eaveIndex = outline.findIndex((edge) => edge.kind === 'eave')
    return kindsByIndex(outline, (index) =>
      index === (eaveIndex + 1) % outline.length ? 'eave' : 'gable',
    )
  }
  return kinds
}

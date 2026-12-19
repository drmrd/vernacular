import { nextOf, woundConvexLoop } from '../geometry/convex-loop-rules'
import { subtract, unit, dot } from '../geometry/vector'
import type { Porch, PorchEdge } from '../model/porch'
import type { RoofEdgeKind } from '../model/roof'
import type { Floor, PeriodId, Point } from '../model/types'
import { porchPresetFor, type PorchPreset } from '../registries/porch-presets'
import { edgeKindsForForm, type RoofForm } from '../roof/roof-form'
import { createPorch } from './create-porch'
import { withNewPorchSteps, type NewFlightPlace } from './new-porch-steps'
import { withAttachedEdges } from './porch-attachment'
import { edgeLength } from './porch-flight-span'

export interface StartingPorchInput {
  readonly id: string
  /** The drawn corners, in either winding. */
  readonly corners: readonly Point[]
  readonly walls: Floor['walls']
  readonly period: PeriodId
}

function defaultRoofEdgeKind(edge: PorchEdge): RoofEdgeKind {
  return edge.kind === 'attached' ? 'abutting' : 'eave'
}

function withRoofEdgeKinds(edges: readonly PorchEdge[], form: RoofForm): PorchEdge[] {
  const kinds = edgeKindsForForm(
    edges.map((edge) => ({ id: edge.id, start: edge.start, kind: defaultRoofEdgeKind(edge) })),
    form,
  )
  return edges.map((edge) => ({ ...edge, roofEdge: kinds[edge.id] ?? defaultRoofEdgeKind(edge) }))
}

function directionOf(outline: readonly PorchEdge[], index: number, edge: PorchEdge): Point {
  return unit(subtract(nextOf(outline, index, edge).start, edge.start))
}

/** The open edges that face away from the single attached edge, or all open edges otherwise. */
function edgesFacingAwayFromHouse(outline: readonly PorchEdge[]): PorchEdge[] {
  const open = outline.filter((edge) => edge.kind === 'open')
  const attached = outline.filter((edge) => edge.kind === 'attached')
  const [house] = attached
  if (house === undefined || attached.length > 1) return open
  const houseDirection = directionOf(outline, outline.indexOf(house), house)
  const alignment = (edge: PorchEdge): number =>
    dot(directionOf(outline, outline.indexOf(edge), edge), houseDirection)
  const mostOpposed = Math.min(...open.map(alignment))
  return open.filter((edge) => alignment(edge) <= mostOpposed + Number.EPSILON)
}

function flightPlaceFor(outline: readonly PorchEdge[]): NewFlightPlace | undefined {
  const longest = edgesFacingAwayFromHouse(outline).reduce<PorchEdge | undefined>(
    (best, edge) =>
      best === undefined || edgeLength(outline, edge) > edgeLength(outline, best) ? edge : best,
    undefined,
  )
  return longest && { edgeId: longest.id, position: edgeLength(outline, longest) / 2 }
}

function presetOptions(preset: PorchPreset): Partial<Parameters<typeof createPorch>[0]> {
  return {
    ...(preset.supports && { supports: { ...preset.supports } }),
    ...(preset.railing && { railing: { ...preset.railing } }),
    ...(preset.roof && { roof: { pitch: preset.roof.pitch, overhang: preset.roof.overhang } }),
  }
}

/**
 * The porch a drawn rectangle starts as: edges on a wall face marked attached and the rest open,
 * the period's deck, supports, railing, and roof copied from its preset, and one flight on the
 * open edge facing away from the house. Throws when the corners enclose no area.
 */
export function startingPorch(input: StartingPorchInput): Porch {
  const preset = porchPresetFor(input.period)
  const corners = input.corners.map((start) => ({ id: globalThis.crypto.randomUUID(), start }))
  const marked = withAttachedEdges(woundConvexLoop(corners, 'porch').edges, input.walls)
  const edges = preset.roof === undefined ? marked : withRoofEdgeKinds(marked, preset.roof.form)
  const place = flightPlaceFor(edges)
  const porch = createPorch({
    id: input.id,
    edges,
    deckDrop: preset.deckDrop,
    ...presetOptions(preset),
  })
  return { ...porch, steps: place === undefined ? [] : (withNewPorchSteps(porch, place) ?? []) }
}

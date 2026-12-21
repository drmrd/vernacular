import { cornersOf, nextOf, previousOf } from '../geometry/convex-loop-rules'
import { hasInsideCorner } from '../geometry/right-angle-loop'
import type { Porch, PorchEdge, PorchSteps } from '../model/porch'
import type { Floor, PeriodId, Point } from '../model/types'
import { porchPresetFor, type PorchPreset } from '../registries/porch-presets'
import { edgeKindsForForm, type RoofForm } from '../roof/roof-form'
import { createPorch, type NewPorchOptions } from './create-porch'
import { withNewPorchSteps, type NewFlightPlace } from './new-porch-steps'
import { withAttachedEdges } from './porch-attachment'
import { edgeLength, longestEdge } from './porch-flight-span'
import { defaultRoofEdgeKind, porchRoofEdge } from './porch-roof'
import { woundPorchOutline } from './porch-winding'

export interface StartingPorchInput {
  readonly id: string
  /** The drawn corners, in either winding. */
  readonly corners: readonly Point[]
  readonly walls: Floor['walls']
  readonly period: PeriodId
}

function meetsAttachedEdge(outline: readonly PorchEdge[], edge: PorchEdge): boolean {
  const index = outline.indexOf(edge)
  return [previousOf, nextOf].some((neighbor) => neighbor(outline, index, edge).kind === 'attached')
}

/** The open edges that share no corner with an attached edge, or all open edges when none qualify. */
function openEdgesClearOfTheHouse(outline: readonly PorchEdge[]): PorchEdge[] {
  const open = outline.filter((edge) => edge.kind === 'open')
  const clear = open.filter((edge) => !meetsAttachedEdge(outline, edge))
  return clear.length > 0 ? clear : open
}

/** An eave on every open edge, but for a shed a gable where an arm ends against the house. */
function withRoofEdgeKindsOfArms(edges: readonly PorchEdge[], form: RoofForm): PorchEdge[] {
  const clear = openEdgesClearOfTheHouse(edges)
  return edges.map((edge) => {
    const endsArm = form === 'shed' && edge.kind === 'open' && !clear.includes(edge)
    return { ...edge, roofEdge: endsArm ? 'gable' : defaultRoofEdgeKind(edge) }
  })
}

function withRoofEdgeKinds(edges: readonly PorchEdge[], form: RoofForm): PorchEdge[] {
  if (hasInsideCorner(cornersOf(edges))) return withRoofEdgeKindsOfArms(edges, form)
  const kinds = edgeKindsForForm(edges.map(porchRoofEdge), form)
  // The fallback only satisfies noUncheckedIndexedAccess; edgeKindsForForm keys every edge.
  return edges.map((edge) => ({ ...edge, roofEdge: kinds[edge.id] ?? porchRoofEdge(edge).kind }))
}

function flightPlaceFor(outline: readonly PorchEdge[]): NewFlightPlace | undefined {
  const longest = longestEdge(outline, openEdgesClearOfTheHouse(outline))
  return longest && { edgeId: longest.id, position: edgeLength(outline, longest) / 2 }
}

function presetOptions(
  preset: PorchPreset,
): Pick<NewPorchOptions, 'supports' | 'railing' | 'roof'> {
  return {
    ...(preset.supports && { supports: { ...preset.supports } }),
    ...(preset.railing && { railing: { ...preset.railing } }),
    ...(preset.roof && { roof: { pitch: preset.roof.pitch, overhang: preset.roof.overhang } }),
  }
}

/**
 * The porch's one starting flight, with an id derived from the porch's own.
 * Empty when no edge can take a flight.
 */
function startingSteps(porch: Porch, place: NewFlightPlace | undefined): PorchSteps[] {
  const [flight] = place === undefined ? [] : (withNewPorchSteps(porch, place) ?? [])
  return flight === undefined ? [] : [{ ...flight, id: `${porch.id}-steps` }]
}

/**
 * The porch a drawn outline starts as: edges on a wall face marked attached and the rest open,
 * the period's deck, supports, railing, and roof copied from its preset, and one flight on the
 * longest open edge clear of the house. The outline may have inside corners. Throws when it breaks a
 * rule of the porch outline.
 */
export function startingPorch(input: StartingPorchInput): Porch {
  const preset = porchPresetFor(input.period)
  const drawn = input.corners.map(
    (start, index): PorchEdge => ({ id: `${input.id}-edge-${index}`, start, kind: 'open' }),
  )
  const marked = withAttachedEdges(woundPorchOutline(drawn).edges, input.walls)
  const edges = preset.roof === undefined ? marked : withRoofEdgeKinds(marked, preset.roof.form)
  const place = flightPlaceFor(edges)
  const porch = createPorch({
    id: input.id,
    edges,
    deckDrop: preset.deckDrop,
    ...presetOptions(preset),
  })
  return { ...porch, steps: startingSteps(porch, place) }
}

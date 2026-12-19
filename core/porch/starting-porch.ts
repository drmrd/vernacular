import { nextOf, previousOf, woundConvexLoop } from '../geometry/convex-loop-rules'
import type { Porch, PorchEdge, PorchSteps } from '../model/porch'
import type { Floor, PeriodId, Point } from '../model/types'
import { porchPresetFor, type PorchPreset } from '../registries/porch-presets'
import { edgeKindsForForm, type RoofForm } from '../roof/roof-form'
import { createPorch, type NewPorchOptions } from './create-porch'
import { withNewPorchSteps, type NewFlightPlace } from './new-porch-steps'
import { withAttachedEdges } from './porch-attachment'
import { edgeLength, longestEdge } from './porch-flight-span'
import { porchRoofEdge } from './porch-roof'

export interface StartingPorchInput {
  readonly id: string
  /** The drawn corners, in either winding. */
  readonly corners: readonly Point[]
  readonly walls: Floor['walls']
  readonly period: PeriodId
}

function withRoofEdgeKinds(edges: readonly PorchEdge[], form: RoofForm): PorchEdge[] {
  const kinds = edgeKindsForForm(edges.map(porchRoofEdge), form)
  // The fallback only satisfies noUncheckedIndexedAccess; edgeKindsForForm keys every edge.
  return edges.map((edge) => ({ ...edge, roofEdge: kinds[edge.id] ?? porchRoofEdge(edge).kind }))
}

/** The open edges that share no corner with an attached edge, or all open edges when none qualify. */
function openEdgesClearOfTheHouse(outline: readonly PorchEdge[]): PorchEdge[] {
  const open = outline.filter((edge) => edge.kind === 'open')
  const clear = open.filter((edge) => {
    const index = outline.indexOf(edge)
    return (
      previousOf(outline, index, edge).kind !== 'attached' &&
      nextOf(outline, index, edge).kind !== 'attached'
    )
  })
  return clear.length > 0 ? clear : open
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
 * longest open edge clear of the house. Throws when the corners enclose no area.
 */
export function startingPorch(input: StartingPorchInput): Porch {
  const preset = porchPresetFor(input.period)
  const corners = input.corners.map((start, index) => ({ id: `${input.id}-edge-${index}`, start }))
  const marked = withAttachedEdges(woundConvexLoop(corners, 'porch').edges, input.walls)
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

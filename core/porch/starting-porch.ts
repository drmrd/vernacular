import type { Porch, PorchEdge } from '../model/porch'
import type { Floor, PeriodId, Point } from '../model/types'
import { porchPresetFor, type PorchPreset } from '../registries/porch-presets'
import { createPorch, type NewPorchOptions } from './create-porch'
import { withAttachedEdges } from './porch-attachment'
import { woundPorchOutline } from './porch-winding'
import { withStartingRoofEdgeKinds } from './starting-roof-edges'

export interface StartingPorchInput {
  readonly id: string
  /** The drawn corners, in either winding. */
  readonly corners: readonly Point[]
  readonly walls: Floor['walls']
  readonly period: PeriodId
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
 * The porch a drawn outline starts as: edges on a wall face marked attached and the rest open,
 * the period's deck, supports, railing, and roof copied from its preset, and no steps. The outline
 * may have inside corners. Throws when it breaks a rule of the porch outline.
 */
export function startingPorch(input: StartingPorchInput): Porch {
  const preset = porchPresetFor(input.period)
  const drawn = input.corners.map(
    (start, index): PorchEdge => ({ id: `${input.id}-edge-${index}`, start, kind: 'open' }),
  )
  const marked = withAttachedEdges(woundPorchOutline(drawn).edges, input.walls)
  const edges =
    preset.roof === undefined ? marked : withStartingRoofEdgeKinds(marked, preset.roof.form)
  return createPorch({
    id: input.id,
    edges,
    deckDrop: preset.deckDrop,
    ...presetOptions(preset),
  })
}

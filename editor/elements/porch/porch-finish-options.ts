import type { Porch, PorchPart, PorchSurfaceRef, SurfaceRef } from '../../../core'
import { surfaceKey, wholeSurfaceOf } from '../../../core'
import { porchRoofPlaneNames } from './porch-roof-side-names'

export interface FinishOption {
  value: string
  label: string
  surface: PorchSurfaceRef
}

type PartLabelKey = PorchPart | Exclude<PorchSurfaceRef['kind'], 'porch-part'>

/* eslint-disable @typescript-eslint/naming-convention -- the keys are surface kinds */
const PART_LABELS: Record<PartLabelKey, string> = {
  'porch-floor': 'Deck',
  steps: 'Steps',
  columns: 'Columns',
  piers: 'Piers',
  railing: 'Railing',
  trim: 'Trim',
  base: 'Base',
  'porch-ceiling': 'Ceiling',
  'porch-roof': 'Roof',
  'porch-roof-deck': 'Roof deck',
  'porch-gutter': 'Gutter lining',
}
/* eslint-enable @typescript-eslint/naming-convention */

export function partOption(surface: PorchSurfaceRef): FinishOption {
  const part = surface.kind === 'porch-part' ? surface.part : surface.kind
  return { value: surfaceKey(surface), label: PART_LABELS[part], surface }
}

// The part the active surface belongs to, so a roof plane chooses the roof; else the first part.
export function chosenPart(
  options: readonly FinishOption[],
  active: SurfaceRef | null,
): FinishOption | undefined {
  const key = active === null ? undefined : surfaceKey(wholeSurfaceOf(active))
  return options.find((option) => option.value === key) ?? options[0]
}

// "South plane" on a plain roof; "South plane (lower)" or "South plane (upper)" on one with a profile.
function planeLabel(porch: Porch, name: string, tier: number | undefined): string {
  if (porch.roof?.profile === undefined) return name
  return `${name} (${tier === undefined ? 'lower' : 'upper'})`
}

/** One option for the whole roof, for each plane by the side it faces, and for the roof deck. */
export function roofPlaneOptions(
  porch: Porch,
  roofParts: readonly PorchSurfaceRef[],
  northBearing: number | undefined,
): FinishOption[] {
  const names = porchRoofPlaneNames(porch, northBearing)
  return roofParts.map((surface) => {
    if (surface.kind !== 'porch-roof') return partOption(surface)
    const { edgeId, tier } = surface
    const label =
      edgeId === undefined ? 'Whole roof' : planeLabel(porch, names.get(edgeId) ?? 'Plane', tier)
    return { value: surfaceKey(surface), label, surface }
  })
}

/** The option of the active surface itself; else the first one, the whole roof. */
export function chosenPlane(
  options: readonly FinishOption[],
  active: SurfaceRef | null,
): FinishOption | undefined {
  const key = active === null ? undefined : surfaceKey(active)
  return options.find((option) => option.value === key) ?? options[0]
}

/** A plane of the roof or its deck, which draws with the roof's finish. The whole roof is none. */
export function isPlane(surface: PorchSurfaceRef): boolean {
  return (
    (surface.kind === 'porch-roof' && surface.edgeId !== undefined) ||
    surface.kind === 'porch-roof-deck'
  )
}

/** The button that clears a surface's own finish, named after what then shows. */
export function clearFinishLabel(surface: PorchSurfaceRef): string | undefined {
  return isPlane(surface) ? 'Same as the roof' : undefined
}

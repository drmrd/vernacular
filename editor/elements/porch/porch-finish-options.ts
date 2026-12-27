import type { Porch, PorchPart, PorchSceneNode, PorchSurfaceRef, SurfaceRef } from '../../../core'
import { porchBaseFallback, surfaceKey, wholeSurfaceOf } from '../../../core'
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

/** A roof plane belongs to the roof among the parts, but the gutter lining is a part of its own. */
export function partSurfaceOf(surface: SurfaceRef): SurfaceRef {
  return surface.kind === 'porch-gutter' ? surface : wholeSurfaceOf(surface)
}

/** The option of the surface itself; else the first one. */
export function chosenOption(
  options: readonly FinishOption[],
  surface: SurfaceRef | null,
): FinishOption | undefined {
  const key = surface === null ? undefined : surfaceKey(surface)
  return options.find((option) => option.value === key) ?? options[0]
}

/** A plane of the roof or its deck, which draws with the roof's finish. The whole roof is none. */
function isPlane(surface: PorchSurfaceRef): boolean {
  return (
    (surface.kind === 'porch-roof' && surface.edgeId !== undefined) ||
    surface.kind === 'porch-roof-deck'
  )
}

/** What a surface with no finish of its own shows, and the button that brings that back. */
export interface FinishFallback {
  clearLabel: string
  /** The surface whose finish shows. Absent: the neutral look shows. */
  lender?: PorchSurfaceRef
}

/** A roof plane falls back to the roof, a wood base to the trim, and the lining to its liner. */
export function finishFallback(
  surface: PorchSurfaceRef,
  node: PorchSceneNode,
): FinishFallback | undefined {
  if (isPlane(surface)) {
    const roof: PorchSurfaceRef = { kind: 'porch-roof', porchId: surface.porchId }
    return { clearLabel: 'Same as the roof', lender: roof }
  }
  if (surface.kind === 'porch-gutter') return { clearLabel: 'Same as the liner' }
  if (surface.kind !== 'porch-part' || surface.part !== 'base') return undefined
  const lender = porchBaseFallback(node)
  return lender === undefined ? undefined : { clearLabel: 'Same as the trim', lender }
}

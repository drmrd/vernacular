import type {
  Porch,
  PorchFinishSurfaces,
  PorchPart,
  PorchSceneNode,
  PorchSurfaceRef,
  SurfaceRef,
} from '../../../core'
import {
  porchBaseFallback,
  porchFinishSurfaces,
  surfaceKey,
  wholeSurfaceOf,
  woundStoredPorch,
} from '../../../core'
import { isSurfaceOfPorch } from '../../paint/entity-surface'
import { SCOPE_LABEL } from '../../plan/use-take-off'
import { porchFlightNames } from './porch-flight-names'
import { porchRoofPlaneNames } from './porch-roof-side-names'

interface FinishOption {
  value: string
  label: string
  surface: PorchSurfaceRef
}

/** The flight a surface is limited to. Undefined for the steps as a whole and for other parts. */
function flightIdOf(surface: PorchSurfaceRef): string | undefined {
  return surface.kind === 'porch-part' ? surface.stepsId : undefined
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

function partOption(surface: PorchSurfaceRef): FinishOption {
  const part = surface.kind === 'porch-part' ? surface.part : surface.kind
  return { value: surfaceKey(surface), label: PART_LABELS[part], surface }
}

// "South plane" on a plain roof; "South plane (lower)" or "South plane (upper)" on one with a profile.
function planeLabel(porch: Porch, name: string, tier: number | undefined): string {
  if (porch.roof?.profile === undefined) return name
  return `${name} (${tier === undefined ? 'lower' : 'upper'})`
}

/** One option for the whole roof, for each plane by the side it faces, and for the roof deck. */
function roofPlaneOptions(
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

/** One option for all the steps and one for each flight, by the name the steps list gives it. */
function flightOptions(
  porch: Porch,
  stepsParts: readonly PorchSurfaceRef[],
  northBearing: number | undefined,
): FinishOption[] {
  const names = porchFlightNames(woundStoredPorch(porch), northBearing)
  return stepsParts.map((surface) => {
    const stepsId = flightIdOf(surface)
    const label = stepsId === undefined ? 'All steps' : (names.get(stepsId) ?? 'Steps')
    return { value: surfaceKey(surface), label, surface }
  })
}

/** A roof plane belongs to the roof among the parts, but the gutter lining is a part of its own. */
function partSurfaceOf(surface: SurfaceRef): SurfaceRef {
  return surface.kind === 'porch-gutter' ? surface : wholeSurfaceOf(surface)
}

/** One list of the section: its label, its options, and the one that is pressed. */
export interface FinishChoice {
  label: string
  options: readonly FinishOption[]
  /** Undefined while the porch does not draw the surface that was chosen. */
  chosen: FinishOption | undefined
}

function finishChoice(
  label: string,
  options: readonly FinishOption[],
  surface: SurfaceRef,
): FinishChoice {
  const key = surfaceKey(surface)
  return { label, options, chosen: options.find((option) => option.value === key) }
}

interface FinishChoicesRequest {
  porch: Porch
  node: PorchSceneNode
  northBearing: number | undefined
  activeSurface: SurfaceRef | null
  hasFinish: (surface: SurfaceRef) => boolean
}

type PieceRequest = Pick<FinishChoicesRequest, 'porch' | 'northBearing' | 'hasFinish'> & {
  target: PorchSurfaceRef
}

/**
 * One flight is the steps, so it is listed only while a flight is the target, drawn or not, or
 * while it has its own finish.
 */
function listsFlights(
  [, ...flights]: readonly PorchSurfaceRef[],
  { target, hasFinish }: PieceRequest,
): boolean {
  return (
    flights.length > 1 ||
    flightIdOf(target) !== undefined ||
    flights.some((flight) => hasFinish(flight))
  )
}

/** The planes of the roof or the flights of the steps. Undefined for a part with no such list. */
function pieceChoice(
  part: PorchSurfaceRef,
  { roofParts, stepsParts }: PorchFinishSurfaces,
  request: PieceRequest,
): FinishChoice | undefined {
  const { porch, northBearing, target } = request
  if (part.kind === 'porch-roof') {
    return finishChoice('Roof plane', roofPlaneOptions(porch, roofParts, northBearing), target)
  }
  const isSteps = part.kind === 'porch-part' && part.part === 'steps'
  if (!isSteps || !listsFlights(stepsParts, request)) return undefined
  return finishChoice('Flight', flightOptions(porch, stepsParts, northBearing), target)
}

interface FinishChoices {
  part: FinishChoice
  /** Undefined for a part that takes its finish only as a whole, and while no part is chosen. */
  piece: FinishChoice | undefined
}

/** The part to finish and the piece of it. Undefined for a porch that draws nothing. */
export function finishChoices(request: FinishChoicesRequest): FinishChoices | undefined {
  const { porch, node, activeSurface, hasFinish } = request
  const surfaces = porchFinishSurfaces(porch, node, hasFinish)
  const [firstPart] = surfaces.parts
  if (firstPart === undefined) return undefined
  const target = isSurfaceOfPorch(activeSurface, porch.id) ? activeSurface : firstPart
  const part = finishChoice(SCOPE_LABEL, surfaces.parts.map(partOption), partSurfaceOf(target))
  const piece = part.chosen && pieceChoice(part.chosen.surface, surfaces, { ...request, target })
  return { part, piece }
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

/**
 * A roof plane falls back to the roof, a flight to the steps, a wood base to the trim, and the
 * lining to its liner.
 */
export function finishFallback(
  surface: PorchSurfaceRef,
  node: PorchSceneNode,
): FinishFallback | undefined {
  if (isPlane(surface)) {
    const roof: PorchSurfaceRef = { kind: 'porch-roof', porchId: surface.porchId }
    return { clearLabel: 'Same as the roof', lender: roof }
  }
  if (flightIdOf(surface) !== undefined) {
    return { clearLabel: 'Same as the steps', lender: node.surfaces.steps }
  }
  if (surface.kind === 'porch-gutter') return { clearLabel: 'Same as the liner' }
  if (surface.kind !== 'porch-part' || surface.part !== 'base') return undefined
  const lender = porchBaseFallback(node)
  return lender === undefined ? undefined : { clearLabel: 'Same as the trim', lender }
}

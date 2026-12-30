import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { Porch } from '../model/porch'
import type { RoofGeometry } from '../roof/roof-geometry'
import { deriveRoofGeometry } from '../roof/roof-geometry'
import type { PorchBeam, PorchCeiling } from './porch-beam-ceiling'
import { porchBeams, porchCeiling } from './porch-beam-ceiling'
import type { PorchApron, PorchDeck } from './porch-deck'
import { porchAprons, porchArea, porchDeck } from './porch-deck'
import type { PorchContext, PorchLevels } from './porch-levels'
import { porchLevels } from './porch-levels'
import type { PorchRailingRun } from './porch-railing'
import { porchRailing } from './porch-railing'
import { porchRoof } from './porch-roof'
import { acceptedPorch } from './porch-rules'
import type { PorchFlight } from './porch-steps'
import { porchFlights } from './porch-steps'
import type { PorchColumn, PorchPier } from './porch-supports'
import { porchColumns, porchPiers } from './porch-supports'

export interface PorchGeometry {
  porchId: string
  area: number
  levels: PorchLevels
  deck?: PorchDeck
  aprons: PorchApron[]
  columns: PorchColumn[]
  piers: PorchPier[]
  beams: PorchBeam[]
  ceiling?: PorchCeiling
  railings: PorchRailingRun[]
  flights: PorchFlight[]
  roof?: RoofGeometry
}

/** A porch's geometry without its roof, which a scene node carries as a roof node instead. */
export type PorchPartsGeometry = Omit<PorchGeometry, 'roof'>

function emptyPorchParts(candidate: Porch, context: PorchContext): PorchPartsGeometry {
  return {
    porchId: candidate.id,
    area: 0,
    levels: porchLevels(candidate, context),
    aprons: [],
    columns: [],
    piers: [],
    beams: [],
    railings: [],
    flights: [],
  }
}

function acceptedPorchParts(porch: Porch, context: PorchContext): PorchPartsGeometry {
  const levels = porchLevels(porch, context)
  const { floor, bayGrounds } = context
  const isCeilingBesideBays = levels.plateHeight <= floor.defaultCeilingHeight + LENGTH_TOLERANCE_MM
  // A bay may hang over a deck that lies lower than its floor (ADR-0329).
  const isDeckLevelWithBays = levels.deckTop >= -LENGTH_TOLERANCE_MM
  const parts: PorchPartsGeometry = {
    porchId: porch.id,
    area: porchArea(porch),
    levels,
    aprons: porchAprons(porch, levels),
    columns: porchColumns(porch, levels),
    piers: porchPiers(porch, levels),
    beams: porchBeams(porch, levels),
    railings: porchRailing(porch, levels),
    deck: porchDeck(porch, levels, isDeckLevelWithBays ? bayGrounds : undefined),
    flights: porchFlights(porch, levels),
  }
  const ceiling = porchCeiling(porch, levels, isCeilingBesideBays ? bayGrounds : undefined)
  if (ceiling !== undefined) parts.ceiling = ceiling
  return parts
}

/**
 * Every part of the porch but its roof, given `accepted`, what `acceptedPorch` gives for the
 * candidate. A porch that breaks a rule gives the empty parts that `derivePorchGeometry` describes.
 */
export function derivePorchParts(
  candidate: Porch,
  accepted: Porch | undefined,
  context: PorchContext,
): PorchPartsGeometry {
  if (accepted === undefined) return emptyPorchParts(candidate, context)
  return acceptedPorchParts(accepted, context)
}

/**
 * Checks the porch first; a porch that breaks a rule gives an empty geometry, never an error.
 * The empty geometry holds the candidate's id, an area of 0, the candidate's levels (derived
 * without the check, so not to be trusted), empty lists, and no deck, ceiling, or roof key. An
 * accepted porch has no roof key when it has no roof and when its outline has inside corners:
 * `porchRoofBodies` gives the bodies of such a roof.
 */
export function derivePorchGeometry(candidate: Porch, context: PorchContext): PorchGeometry {
  const porch = acceptedPorch(candidate)
  const geometry: PorchGeometry = derivePorchParts(candidate, porch, context)
  const roof = porch === undefined ? undefined : porchRoof(porch)
  if (roof !== undefined) geometry.roof = deriveRoofGeometry(roof, context.floor)
  return geometry
}

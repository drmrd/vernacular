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

function emptyPorchGeometry(candidate: Porch, context: PorchContext): PorchGeometry {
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

/**
 * Checks the porch first; a porch that breaks a rule gives an empty geometry, never an error.
 * The empty geometry holds the candidate's id, an area of 0, the candidate's levels (derived
 * without the check, so not to be trusted), empty lists, and no deck, ceiling, or roof key.
 */
export function derivePorchGeometry(candidate: Porch, context: PorchContext): PorchGeometry {
  const porch = acceptedPorch(candidate)
  if (porch === undefined) return emptyPorchGeometry(candidate, context)
  const levels = porchLevels(porch, context)
  const geometry: PorchGeometry = {
    porchId: porch.id,
    area: porchArea(porch),
    levels,
    aprons: porchAprons(porch, levels),
    columns: porchColumns(porch, levels),
    piers: porchPiers(porch, levels),
    beams: porchBeams(porch, levels),
    railings: porchRailing(porch, levels),
    deck: porchDeck(porch, levels),
    flights: porchFlights(porch, levels),
  }
  const ceiling = porchCeiling(porch, levels)
  if (ceiling !== undefined) geometry.ceiling = ceiling
  const roof = porchRoof(porch)
  if (roof !== undefined) geometry.roof = deriveRoofGeometry(roof, context.floor)
  return geometry
}

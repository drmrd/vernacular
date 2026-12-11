import type { Porch } from '../model/porch'
import type { Floor } from '../model/types'

/** Placeholder depth of the beam that carries the porch roof. */
export const PORCH_BEAM_DEPTH_MM = 200

/** Placeholder thickness of the porch deck. */
export const PORCH_DECK_THICKNESS_MM = 150

/** How far inside the deck edge the railing line stands on a porch with no supports. */
export const PORCH_RAILING_INSET_MM = 50

/** The height of the porch roof's plate above the finished floor of its floor. */
export function porchPlateHeight(porch: Porch, floor: Pick<Floor, 'defaultCeilingHeight'>): number {
  return porch.plateHeight ?? floor.defaultCeilingHeight
}

/** The bottom of the beam that carries the porch roof, above the finished floor. */
export function porchBeamBottom(porch: Porch, floor: Pick<Floor, 'defaultCeilingHeight'>): number {
  return beamBottomUnder(porchPlateHeight(porch, floor))
}

/** The bottom of a beam under a plate at `plateHeight`, above the finished floor. */
export function beamBottomUnder(plateHeight: number): number {
  return plateHeight - PORCH_BEAM_DEPTH_MM
}

/** The top of a pier above the finished floor: the deck sits `deckDrop` below it. */
export function porchPierTop(pierHeight: number, porch: Pick<Porch, 'deckDrop'>): number {
  return pierHeight - porch.deckDrop
}

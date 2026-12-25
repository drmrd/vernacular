import type { Porch } from '../model/porch'
import type { Floor } from '../model/types'

/** Placeholder depth of the beam that carries the porch roof. */
export const PORCH_BEAM_DEPTH_MM = 200

/** Placeholder thickness of the porch deck. */
export const PORCH_DECK_THICKNESS_MM = 150

/** How far the apron stands behind the outer faces of the piers, under the edge of the deck. */
export const PORCH_APRON_SETBACK_MM = 25

/** How far the edge of the deck stands behind the outer faces of piers that rise through it. */
export const PORCH_DECK_SETBACK_MM = 10

/**
 * How far that deck runs past the wall line of an attached edge. The house can cover less than the
 * whole edge, and past its end the side of the deck must not lie in the plane of the pier backs.
 */
export const PORCH_DECK_WALL_LAP_MM = 10

/** How far inside the deck edge the railing line stands on a porch with no supports. */
export const PORCH_RAILING_INSET_MM = 50

/** Placeholder width of one baluster in a porch railing. */
export const BALUSTER_WIDTH_MM = 40

/** The widest clear gap the railing allows between neighboring balusters or a baluster and a post. */
export const MAXIMUM_BALUSTER_GAP_MM = 100

/** How far a porch railing rail reaches across the railing's line. */
export const PORCH_RAIL_DEPTH_MM = 50

/** How tall a porch railing rail is. */
export const PORCH_RAIL_HEIGHT_MM = 50

/** The gap between the deck top and the underside of the bottom rail of a porch railing. */
export const PORCH_BOTTOM_RAIL_CLEARANCE_MM = 75

/** The tallest riser a flight of porch steps allows. */
export const MAXIMUM_RISER_HEIGHT_MM = 190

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

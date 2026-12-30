import { distance } from '../geometry/point'
import { nearestPointOnSegment } from '../geometry/segment'
import { LENGTH_TOLERANCE_MM, snapPointToDerivedGrid } from '../geometry/tolerance'
import type { PorchCheekWalls, PorchSteps } from '../model/porch'
import type { Point } from '../model/types'
import { atHeight, type RoofPoint } from '../roof/roof-body'
import { flightStrip, pointInFlight, type FlightFrame } from './porch-flight-frame'
import type { PorchLevels } from './porch-levels'

/** The largest part of the width of a flight that one of its two walls takes. */
const LARGEST_WALL_SHARE = 0.25

/** The cheek walls a flight takes when they are turned on. */
export const DEFAULT_PORCH_CHEEK_WALLS: PorchCheekWalls = {
  top: 'sloped',
  height: 200,
  thickness: 200,
}

/** One low wall along a side of a flight, solid from the bottom of the flight up to its top. */
export interface PorchCheekWall {
  /** The top line of the face nearer the start of the edge, from the solid deck out to the foot. */
  startFace: RoofPoint[]
  /** The top line of the other face. Point by point it is across the wall from `startFace`. */
  endFace: RoofPoint[]
  bottom: number
  /**
   * The four corners in plan, counterclockwise, from the outline of the porch to the foot: what
   * the plan draws and a click hits. The top lines can start behind it, at a set-back deck.
   */
  footprint: Point[]
}

/** What the walls of a flight follow. The flight has at least one tread. */
export interface WalledFlight {
  walls: PorchCheekWalls
  width: number
  treadDepth: number
  treadCount: number
  riserHeight: number
  levels: PorchLevels
}

/** A point of the top line of a wall: `depth` millimeters out from the edge, at `height`. */
interface TopLinePoint {
  depth: number
  height: number
}

/** How thick each wall is drawn: the stored thickness, and at most a quarter of the flight's width. */
export function cheekWallThickness(
  flight: Pick<PorchSteps, 'width'>,
  walls: PorchCheekWalls,
): number {
  return Math.min(walls.thickness, flight.width * LARGEST_WALL_SHARE)
}

/**
 * How far from the middle of a flight its treads reach to each side: to the inner face of the wall
 * there, or to half the width of a flight with no walls.
 */
export function halfTreadWidth(
  flight: Pick<PorchSteps, 'width'>,
  walls: PorchCheekWalls | undefined,
): number {
  return flight.width / 2 - (walls ? cheekWallThickness(flight, walls) : 0)
}

function runOf({ treadCount, treadDepth }: WalledFlight): number {
  return treadCount * treadDepth
}

/** The top line of both walls, from the edge to the foot, never above the deck. */
function topLine(flight: WalledFlight): TopLinePoint[] {
  const { walls, treadDepth, riserHeight, levels } = flight
  const run = runOf(flight)
  // The front edges of the treads lie on a line from the deck top, one riser down for each tread.
  const pointAbove = (depth: number, treadLineDepth: number): TopLinePoint => {
    const treadLine = levels.deckTop - (riserHeight * treadLineDepth) / treadDepth
    return { depth, height: Math.min(levels.deckTop, treadLine + walls.height) }
  }
  if (walls.top === 'level') return [pointAbove(0, treadDepth), pointAbove(run, treadDepth)]
  const bend = (walls.height / riserHeight) * treadDepth
  const bends = bend > LENGTH_TOLERANCE_MM && bend < run - LENGTH_TOLERANCE_MM ? [bend] : []
  return [0, ...bends, run].map((depth) => pointAbove(depth, depth))
}

/**
 * The top line of the wall face `side` millimeters along the edge from the middle of the flight.
 * It starts at the solid deck, which stands behind the edge on a porch with raised piers.
 */
function wallFace(frame: FlightFrame, side: number, top: readonly TopLinePoint[]): RoofPoint[] {
  const line = top.map(({ depth, height }) => atHeight(pointInFlight(frame, side, depth), height))
  const [atEdge] = line
  if (atEdge === undefined) return line
  const atDeck = snapPointToDerivedGrid(nearestPointOnSegment(atEdge, ...frame.deckSide))
  const reachesBack = distance(atDeck, atEdge) > LENGTH_TOLERANCE_MM
  return reachesBack ? [atHeight(atDeck, atEdge.height), ...line] : line
}

/** The wall on the start side of the flight, then the one on the end side. */
export function flightCheekWalls(flight: WalledFlight, frame: FlightFrame): PorchCheekWall[] {
  const { walls, width, levels } = flight
  const top = topLine(flight)
  const depths = { near: 0, far: runOf(flight) }
  const wallBetween = (start: number, end: number): PorchCheekWall => ({
    startFace: wallFace(frame, start, top),
    endFace: wallFace(frame, end, top),
    bottom: levels.grade,
    footprint: flightStrip(frame, { start, end }, depths),
  })
  const outer = width / 2
  const inner = halfTreadWidth(flight, walls)
  return [wallBetween(-outer, -inner), wallBetween(inner, outer)]
}

import { buildWallGraph, wallFaceOffsets } from '../index'
import type { Point, WallFootprint } from '../index'

export interface DrawnWall {
  id: string
  start: Point
  end: Point
  thickness: number
}

export const ORIGIN = { x: 0, y: 0 }
export const THIN = 114
export const THICK = 500

const TENTHS_PER_MILLIMETER = 10
const DEGREES_PER_HALF_TURN = 180
const WALL_LENGTH_MM = 1000

export const at = (x: number, y: number): Point => ({ x, y })
export const tenth = (value: number): number =>
  Math.round(value * TENTHS_PER_MILLIMETER) / TENTHS_PER_MILLIMETER + 0

export function rounded(footprint: WallFootprint): WallFootprint {
  const corner = ({ x, y }: Point) => at(tenth(x), tenth(y))
  return {
    aPlus: corner(footprint.aPlus),
    aMinus: corner(footprint.aMinus),
    bPlus: corner(footprint.bPlus),
    bMinus: corner(footprint.bMinus),
  }
}

export function laidOut(walls: DrawnWall[]) {
  const graph = buildWallGraph(walls)
  const thickness = graph.edges.map(
    (edge) => walls.find((wall) => wall.id === edge.wallId)?.thickness ?? 0,
  )
  return { graph, thickness }
}

/** The lines beside the edge of `wallId` that reaches `farEnd`, as computed. */
export function exactLinesBeside(walls: DrawnWall[], distanceMm: number) {
  const { graph, thickness } = laidOut(walls)
  const offsets = wallFaceOffsets(graph, thickness, distanceMm)
  return (wallId: string, farEnd: Point): WallFootprint => {
    const reaches = (vertex: number) =>
      graph.vertices[vertex]?.x === farEnd.x && graph.vertices[vertex]?.y === farEnd.y
    const index = graph.edges.findIndex(
      (edge) => edge.wallId === wallId && (reaches(edge.a) || reaches(edge.b)),
    )
    return offsets[index] as WallFootprint
  }
}

/** The lines beside the edge of `wallId` that reaches `farEnd`, to a tenth of a millimeter. */
export function linesBeside(walls: DrawnWall[], distanceMm: number) {
  const lines = exactLinesBeside(walls, distanceMm)
  return (wallId: string, farEnd: Point): WallFootprint => rounded(lines(wallId, farEnd))
}

export const polar = (degrees: number): Point => {
  const radians = (degrees * Math.PI) / DEGREES_PER_HALF_TURN
  return at(WALL_LENGTH_MM * Math.cos(radians), WALL_LENGTH_MM * Math.sin(radians))
}

/**
 * A wall from the origin, and where its two lines start, measured along and across it. The corners
 * are turned into the wall's frame as computed and rounded once, there: a corner rounded on the
 * plan axes first can move a tenth of a millimeter along a wall that is not on an axis.
 */
export function startOfWallAt(walls: DrawnWall[], distanceMm: number) {
  const lines = exactLinesBeside(walls, distanceMm)
  return (wallId: string, degrees: number) => {
    const { aPlus, aMinus } = lines(wallId, polar(degrees))
    const radians = (degrees * Math.PI) / DEGREES_PER_HALF_TURN
    const inWallFrame = ({ x, y }: Point) => ({
      along: tenth(x * Math.cos(radians) + y * Math.sin(radians)),
      across: tenth(y * Math.cos(radians) - x * Math.sin(radians)),
    })
    return { left: inWallFrame(aPlus), right: inWallFrame(aMinus) }
  }
}

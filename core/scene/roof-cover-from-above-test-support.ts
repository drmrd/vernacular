import type { Project } from '../model/types'
import type { Bounds } from '../roof/porch-run-on-test-support'
import { createElementKindRegistry } from '../elements/element-kind'
import { nodesOf } from './nodes-of'
import { porchKind } from './porch-kind'
import { roofKind } from './roof-kind'
import type { RoofSceneNode } from './roof-scene-node'
import { createSceneGraphDeriver } from './scene-graph-deriver'

const registry = createElementKindRegistry([roofKind, porchKind])

/** The grid is 100 mm; its offsets keep a sample off every 45 degree line and every whole meter. */
const CELL_MM = 100
const OFFSET_X_MM = 37
const OFFSET_Y_MM = 53
const MARGIN_MM = 500
const SAME_HEIGHT_MM = 1
const MINIMUM_SPAN = 1e-9

interface Corner {
  x: number
  y: number
  height: number
}

interface Piece {
  corners: readonly Corner[]
  bounds: Bounds
}

/** Every roof the project draws: the roofs of the floor and the roofs of its porches. */
export function roofsOf(project: Project): RoofSceneNode[] {
  const graph = createSceneGraphDeriver(registry).derive(project)
  const porchRoofs = nodesOf(graph, porchKind).flatMap(({ roof }) => (roof ? [roof] : []))
  return [...nodesOf(graph, roofKind), ...porchRoofs]
}

function inside(rectangle: Bounds, x: number, y: number): boolean {
  return x >= rectangle.west && x <= rectangle.east && y >= rectangle.south && y <= rectangle.north
}

/** The even-odd test of the polygon in plan; a sample never lies on an edge. */
function holds(corners: readonly Corner[], x: number, y: number): boolean {
  let held = false
  corners.forEach((from, index) => {
    const to = corners[(index + 1) % corners.length]!
    const crosses = from.y > y !== to.y > y
    if (crosses && x < from.x + ((y - from.y) / (to.y - from.y)) * (to.x - from.x)) held = !held
  })
  return held
}

/** The height of the plane through the corners at the point, from the three corners that span most. */
function heightAt(corners: readonly Corner[], x: number, y: number): number {
  const [origin] = corners
  let best = { span: MINIMUM_SPAN, a: 0, b: 0 }
  for (const first of corners) {
    for (const second of corners) {
      const [ux, uy, uh] = [first.x - origin!.x, first.y - origin!.y, first.height - origin!.height]
      const [wx, wy, wh] = [
        second.x - origin!.x,
        second.y - origin!.y,
        second.height - origin!.height,
      ]
      const span = ux * wy - uy * wx
      if (Math.abs(span) > Math.abs(best.span)) {
        best = { span, a: (uh * wy - wh * uy) / span, b: (ux * wh - wx * uh) / span }
      }
    }
  }
  return origin!.height + best.a * (x - origin!.x) + best.b * (y - origin!.y)
}

function piecesOf(roofs: readonly RoofSceneNode[]): Piece[] {
  return roofs
    .flatMap(({ planes }) => planes.flatMap((plane) => plane.pieces))
    .map((corners) => {
      const xs = corners.map(({ x }) => x)
      const ys = corners.map(({ y }) => y)
      const bounds = {
        west: Math.min(...xs),
        east: Math.max(...xs),
        south: Math.min(...ys),
        north: Math.max(...ys),
      }
      return { corners: corners as readonly Corner[], bounds }
    })
}

/** The heights at which the roofs are drawn above the point, one for each piece that holds it. */
function heightsAbove(pieces: readonly Piece[], x: number, y: number): number[] {
  return pieces
    .filter(({ bounds, corners }) => inside(bounds, x, y) && holds(corners, x, y))
    .map(({ corners }) => heightAt(corners, x, y))
}

function drawnTwice(heights: readonly number[]): boolean {
  return heights.some((height, index) =>
    heights.slice(index + 1).some((other) => Math.abs(other - height) < SAME_HEIGHT_MM),
  )
}

/** The area of the roofs seen from above, in square millimeters, that departs from the outlines. */
export interface CoverFault {
  /** Outline area under no roof. */
  missing: number
  /** Area where two pieces of roof are drawn at one height. */
  twice: number
  /** Roof area outside every outline. */
  outside: number
}

/**
 * Compares the roofs seen from above with the outlines, each with its overhangs, on a grid of
 * 100 mm cells. A roof piece over another at another height, as a rake over a lower slope, is
 * not a fault. The outlines are given as rectangles and are computed by the caller, never by the
 * roofs under test.
 */
export function coverFaultOf(
  roofs: readonly RoofSceneNode[],
  outlines: readonly Bounds[],
): CoverFault {
  const pieces = piecesOf(roofs)
  const west = Math.min(...outlines.map((outline) => outline.west)) - MARGIN_MM
  const east = Math.max(...outlines.map((outline) => outline.east)) + MARGIN_MM
  const south = Math.min(...outlines.map((outline) => outline.south)) - MARGIN_MM
  const north = Math.max(...outlines.map((outline) => outline.north)) + MARGIN_MM
  const fault = { missing: 0, twice: 0, outside: 0 }
  for (let x = west + OFFSET_X_MM; x < east; x += CELL_MM) {
    for (let y = south + OFFSET_Y_MM; y < north; y += CELL_MM) {
      const heights = heightsAbove(pieces, x, y)
      const planned = outlines.some((outline) => inside(outline, x, y))
      if (planned && heights.length === 0) fault.missing += CELL_MM * CELL_MM
      if (!planned && heights.length > 0) fault.outside += CELL_MM * CELL_MM
      if (drawnTwice(heights)) fault.twice += CELL_MM * CELL_MM
    }
  }
  return fault
}

/** The area of the rectangle, in square millimeters, with a roof above it, on the same grid. */
export function roofAreaAbove(roofs: readonly RoofSceneNode[], area: Bounds): number {
  const pieces = piecesOf(roofs)
  let covered = 0
  for (let x = area.west + OFFSET_X_MM; x < area.east; x += CELL_MM) {
    for (let y = area.south + OFFSET_Y_MM; y < area.north; y += CELL_MM) {
      if (heightsAbove(pieces, x, y).length > 0) covered += CELL_MM * CELL_MM
    }
  }
  return covered
}

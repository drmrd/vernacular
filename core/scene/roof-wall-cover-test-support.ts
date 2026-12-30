import type { Point } from '../model/types'
import { atHeight, type RoofPoint } from '../roof/roof-body'
import type { RoofSceneNode } from './roof-scene-node'

export type Cover = readonly (readonly RoofPoint[])[]

export function coverOf(node: RoofSceneNode | undefined): Cover {
  if (node?.wallCover === undefined) throw new Error(`no wall cover on ${node?.id ?? 'no node'}`)
  return node.wallCover
}

export function drawnRoofing(node: RoofSceneNode): Cover {
  return node.planes.flatMap((plane) => plane.pieces)
}

export function troughFloors(node: RoofSceneNode): Cover {
  return node.gutters.floors.map((floor) =>
    floor.corners.map((corner) => atHeight(corner, floor.height)),
  )
}

/** The same text for the same pieces, whatever the order of the pieces or of their corners. */
export function keysOf(pieces: Cover): string[] {
  return pieces
    .map((piece) =>
      piece
        .map(({ x, y, height }) => `${x},${y},${height}`)
        .sort()
        .join(' '),
    )
    .sort()
}

function holds(piece: readonly RoofPoint[], { x, y }: Point): boolean {
  const turns = piece.map((from, index) => {
    const to = piece[(index + 1) % piece.length] as RoofPoint
    return (to.x - from.x) * (y - from.y) - (to.y - from.y) * (x - from.x)
  })
  return turns.every((turn) => turn > 0) || turns.every((turn) => turn < 0)
}

/** The height at the point of the plane through three corners of a piece. */
function heightIn(piece: readonly RoofPoint[], { x, y }: Point): number {
  const [a, b, c] = piece as [RoofPoint, RoofPoint, RoofPoint]
  const area = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)
  const u = ((x - a.x) * (c.y - a.y) - (y - a.y) * (c.x - a.x)) / area
  const v = ((b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x)) / area
  return Math.round(a.height + u * (b.height - a.height) + v * (c.height - a.height))
}

/** One height for each piece of the cover that lies over the point. */
export function heightsOver(cover: Cover, point: Point): number[] {
  return cover.filter((piece) => holds(piece, point)).map((piece) => heightIn(piece, point))
}

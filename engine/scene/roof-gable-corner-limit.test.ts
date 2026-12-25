import { describe, expect, it } from 'vitest'

import type { Point, RoofSceneNode } from '../../core'
import { SHED_KINDS, sampleRoof } from '../../core/roof/roof-samples-test-support'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'

import { buildGableWalls } from './roof-gable-builder'
import { nodeOnWalls, trianglesOf, type Triangle } from './roof-gable-corner-test-support'

/** One edge of an outline: its id and the corner where it starts. */
type Edge = [id: string, x: number, y: number]

/** A shed of any outline: the edge with the id `south` is the eave, every other edge a gable. */
function shedOver(edges: readonly Edge[]) {
  const outline = edges.map(([id, x, y]) => ({
    id,
    start: { x, y },
    kind: id === 'south' ? ('eave' as const) : ('gable' as const),
  }))
  return sampleRoof(SHED_KINDS, { outline })
}

/** A corner of 19 degrees, where the faces would cross 608 mm from the corner. */
const sharp = (): RoofSceneNode =>
  nodeOnWalls(
    shedOver([
      ['south', 0, 0],
      ['east', 2000, 0],
      ['west', 1000, 6000],
    ]),
  )

/** A bend of 2 degrees between a 200 mm and a 114 mm wall: the faces would cross 1075 mm away. */
const nearlyStraight = (): RoofSceneNode =>
  nodeOnWalls(
    shedOver([
      ['south', 0, 0],
      ['east', 10000, 0],
      ['northEast', 10000, 6000],
      ['northWest', 5000, 6100],
      ['west', 0, 6000],
    ]),
    { thickness: { northWest: 114 } },
  )

/** How far a face of the wall reaches past the corner along the wall; 0 for a square end. */
function reachPast(
  triangles: readonly Triangle[],
  node: RoofSceneNode,
  { edgeId, side, corner }: { edgeId: string; side: string; corner: Point },
): string {
  const { from, to } = node.gableWalls.find((wall) => wall.edgeId === edgeId)!
  const length = Math.hypot(to.x - from.x, to.y - from.y)
  const toward = Math.hypot(corner.x - to.x, corner.y - to.y) < 1 ? 1 : -1
  const reaches = triangles
    .filter((each) => each.edgeId === edgeId && each.side === side)
    .flatMap((each) => each.corners)
    .map(
      ({ x, y }) =>
        (toward * ((x - corner.x) * (to.x - from.x) + (y - corner.y) * (to.y - from.y))) / length,
    )
  return `${edgeId} ${side} ${Math.round(Math.max(...reaches))}`
}

interface SquareCorner {
  roof: () => RoofSceneNode
  edgeIds: [string, string]
  corner: Point
}

describe('two gable walls at a corner too sharp or too straight for the walls below to miter', () => {
  it.each<[string, SquareCorner]>([
    ['a sharp corner', { roof: sharp, edgeIds: ['east', 'west'], corner: { x: 1000, y: 6000 } }],
    [
      'a nearly straight corner',
      { roof: nearlyStraight, edgeIds: ['northEast', 'northWest'], corner: { x: 5000, y: 6100 } },
    ],
  ])('end square at %s', (_case, { roof, edgeIds, corner }) => {
    const node = roof()
    const triangles = trianglesOf(buildGableWalls(node, new NeutralMaterialProvider(), undefined))

    const faces = edgeIds.flatMap((edgeId) =>
      ['outside', 'inside'].map((side) => ({ edgeId, side, corner })),
    )

    expect(faces.map((face) => reachPast(triangles, node, face))).toEqual(
      faces.map(({ edgeId, side }) => `${edgeId} ${side} 0`),
    )
  })
})

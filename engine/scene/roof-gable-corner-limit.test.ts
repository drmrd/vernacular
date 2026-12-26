import { describe, expect, it } from 'vitest'

import { createFloor, roofSceneNode, type Point, type RoofSceneNode, type Wall } from '../../core'
import { SHED_KINDS, sampleRoof } from '../../core/roof/roof-samples-test-support'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'

import { buildGableWalls } from './roof-gable-builder'
import {
  floorUnder,
  nodeOnWalls,
  trianglesOf,
  type Triangle,
  type WallLayout,
} from './roof-gable-corner-test-support'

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

const SHARP_SHED = shedOver([
  ['south', 0, 0],
  ['east', 2000, 0],
  ['west', 1000, 6000],
])

/** A corner of 19 degrees, where the faces would cross 608 mm from the corner. */
const sharp = (): RoofSceneNode => nodeOnWalls(SHARP_SHED)

const NEARLY_STRAIGHT_SHED = shedOver([
  ['south', 0, 0],
  ['east', 10000, 0],
  ['northEast', 10000, 6000],
  ['northWest', 5000, 6100],
  ['west', 0, 6000],
])

/** A bend of 2 degrees between a 200 mm and a 114 mm wall: the faces would cross 1075 mm away. */
const nearlyStraight = (): RoofSceneNode =>
  nodeOnWalls(NEARLY_STRAIGHT_SHED, { thickness: { northWest: 114 } })

interface Face {
  edgeId: string
  side: string
  /** The corner of the outline toward which the end is read. */
  corner: Point
}

/** The vertices of a face with how far each stands past the corner along the wall. */
function verticesTowardCorner(
  triangles: readonly Triangle[],
  node: RoofSceneNode,
  { edgeId, side, corner }: Face,
) {
  const { from, to } = node.gableWalls.find((wall) => wall.edgeId === edgeId)!
  const length = Math.hypot(to.x - from.x, to.y - from.y)
  const toward = Math.hypot(corner.x - to.x, corner.y - to.y) < 1 ? 1 : -1
  return triangles
    .filter((each) => each.edgeId === edgeId && each.side === side)
    .flatMap((each) => each.corners)
    .map(({ x, y }) => ({
      x,
      y,
      reach:
        (toward * ((x - corner.x) * (to.x - from.x) + (y - corner.y) * (to.y - from.y))) / length,
    }))
}

/** How far a face of the wall reaches past the corner along the wall; 0 for a square end. */
function reachPast(triangles: readonly Triangle[], node: RoofSceneNode, face: Face): string {
  const reaches = verticesTowardCorner(triangles, node, face).map(({ reach }) => reach)
  return `${face.edgeId} ${face.side} ${Math.round(Math.max(...reaches))}`
}

/** The plan points where a face of the wall ends toward the corner. */
function endOfFace(triangles: readonly Triangle[], node: RoofSceneNode, face: Face): string {
  const vertices = verticesTowardCorner(triangles, node, face)
  const furthest = Math.max(...vertices.map(({ reach }) => reach))
  const ends = vertices
    .filter(({ reach }) => furthest - reach < 1)
    .map(({ x, y }) => `${Math.round(x)},${Math.round(y)}`)
  return `${face.edgeId} ${face.side} ${[...new Set(ends)].join(' ')}`
}

const facesAt = (edgeIds: [string, string], corner: Point): Face[] =>
  edgeIds.flatMap((edgeId) => ['outside', 'inside'].map((side) => ({ edgeId, side, corner })))

const drawn = (node: RoofSceneNode): Triangle[] =>
  trianglesOf(buildGableWalls(node, new NeutralMaterialProvider(), undefined))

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
    const triangles = drawn(node)
    const faces = facesAt(edgeIds, corner)

    expect(faces.map((face) => reachPast(triangles, node, face))).toEqual(
      faces.map(({ edgeId, side }) => `${edgeId} ${side} 0`),
    )
  })
})

/** The walls under the sharp shed, their outer faces on the outline. */
const wallsInside = (layout: WallLayout = {}): Wall[] =>
  floorUnder(SHARP_SHED, { inside: true, ...layout }).walls

const sharpOn = (walls: Wall[]): RoofSceneNode =>
  roofSceneNode(SHARP_SHED, createFloor('Ground', { id: 'f1', elevation: 0, walls }))

/** The joined walls with the east side drawn as two walls in line, the shorter one at the apex. */
function wallsWithEastSideInTwo(): Wall[] {
  const [south, east, west] = wallsInside({ joined: true })
  const { start, end } = east!
  const split = { x: start.x + 0.6 * (end.x - start.x), y: start.y + 0.6 * (end.y - start.y) }
  const longer = { ...east!, end: split }
  const atApex = { ...east!, id: 'wall-east-at-apex', start: split }
  return [south!, longer, atApex, west!]
}

/**
 * The 200 mm east wall stopping short of the apex, then a 114 mm wall with its outside face on the
 * outline, so on another center line, that ends where it crosses that of the west wall.
 */
function wallsWithThinRestOnAnotherLine(): Wall[] {
  const [south, longer, atApex] = wallsWithEastSideInTwo()
  const [, thin, west] = wallsInside({ joined: true, thickness: { east: 114 } })
  const { start, end } = thin!
  const split = { x: start.x + 0.6 * (end.x - start.x), y: start.y + 0.6 * (end.y - start.y) }
  return [south!, longer!, { ...thin!, id: atApex!.id, start: split }, west!]
}

const APEX: Point = { x: 1000, y: 6000 }
const SHARP_FACES = facesAt(['east', 'west'], APEX)

describe('two gable walls past the miter limit over walls inside the outline', () => {
  it.each<[string, () => Wall[]]>([
    ['each side is one wall', () => wallsInside({ joined: true })],
    ['one side is two walls in line and the shorter one joins', wallsWithEastSideInTwo],
  ])('end where the walls below end, at their center line crossing, when %s', (_case, walls) => {
    const node = sharpOn(walls())
    const triangles = drawn(node)

    expect(SHARP_FACES.map((face) => endOfFace(triangles, node, face))).toEqual([
      'east outside 1099,5408',
      'east inside 901,5375',
      'west outside 901,5408',
      'west inside 1099,5375',
    ])
  })

  it.each<[string, () => Wall[]]>([
    ['neither wall below ends at the crossing', () => wallsInside()],
    [
      'only one wall below ends at the crossing',
      () => {
        const [south, east] = wallsInside({ joined: true })
        const [, , west] = wallsInside()
        return [south!, east!, west!]
      },
    ],
    [
      'the wall that joins stands on another center line than the longest one',
      wallsWithThinRestOnAnotherLine,
    ],
  ])('keep the corner of the outline where %s', (_case, walls) => {
    const node = sharpOn(walls())
    const triangles = drawn(node)

    expect(SHARP_FACES.map((face) => reachPast(triangles, node, face))).toEqual(
      SHARP_FACES.map(({ edgeId, side }) => `${edgeId} ${side} 0`),
    )
  })

  // The center lines cross about 1075 mm along, so one wall runs on past the outline corner.
  it.each<[string, Required<WallLayout>['thickness'], string[]]>([
    [
      'the second wall is the thinner one',
      { northWest: 114 },
      [
        'northEast outside 3927,6121',
        'northEast inside 3923,5922',
        'northWest outside 3924,6078',
        'northWest inside 3926,5964',
      ],
    ],
    [
      'the first wall is the thinner one',
      { northEast: 114 },
      [
        'northEast outside 6076,6078',
        'northEast inside 6074,5964',
        'northWest outside 6073,6121',
        'northWest inside 6077,5922',
      ],
    ],
  ])('end where the walls below join past the outline corner when %s', (_case, thickness, ends) => {
    const node = nodeOnWalls(NEARLY_STRAIGHT_SHED, { inside: true, joined: true, thickness })
    const triangles = drawn(node)
    const faces = facesAt(['northEast', 'northWest'], { x: 5000, y: 6100 })

    expect(faces.map((face) => endOfFace(triangles, node, face))).toEqual(ends)
  })
})

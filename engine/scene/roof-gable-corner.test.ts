import { describe, expect, it } from 'vitest'

import { roofSceneNode, type Point, type Roof, type RoofSceneNode } from '../../core'
import { rectangleRoof } from '../../core/roof/joined-gable-end-walls-test-support'
import { oneStory, placedOf } from '../../core/roof/joined-roof-samples-test-support'
import { placedRoofBodies } from '../../core/roof/placed-roof-bodies'
import { GABLE_KINDS, SHED_KINDS, sampleRoof } from '../../core/roof/roof-samples-test-support'
import { othersOf } from '../../core/roof/visible-roof-faces-test-support'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'

import { buildGableWalls } from './roof-gable-builder'
import {
  faceEnds,
  facingTheirOwnWall,
  meetingOf,
  miterCover,
  onMiter,
  planFacing,
  spotsPastTheMiter,
  topOwnersAt,
  unreachedEnds,
  uprightFacesAcross,
} from './roof-gable-corner-meeting-test-support'
import {
  WALL_MM,
  coplanarOverlaps,
  floorUnder,
  hipBesideCorner,
  nodeOnWalls,
  slantedShed,
  spotName,
  trianglesOf,
  type Triangle,
  type WallLayout,
} from './roof-gable-corner-test-support'
import { cornersOf } from './roof-node-test-support'
import { meshesOf } from './wall-test-support'

const THIN_WALL_MM = 114

interface CornerCase {
  roof: () => Roof
  layout?: WallLayout
  edgeIds: [string, string]
}

type Corner = [string, CornerCase]

const NORTH_EAST: [string, string] = ['east', 'north']
const NORTH_WEST: [string, string] = ['north', 'west']

const squareShed = (): Roof => sampleRoof(SHED_KINDS)

const LAYOUTS: [string, WallLayout][] = [
  ['walls centered on the outline', {}],
  ['walls inside the outline', { inside: true }],
]

const CORNERS: Corner[] = [
  ...LAYOUTS.flatMap(([name, layout]): Corner[] => [
    [
      `the north-east corner of a square shed, ${name}`,
      { roof: squareShed, layout, edgeIds: NORTH_EAST },
    ],
    [
      `the north-west corner of a square shed, ${name}`,
      { roof: squareShed, layout, edgeIds: NORTH_WEST },
    ],
  ]),
  ['a corner of 60 degrees', { roof: slantedShed, edgeIds: NORTH_EAST }],
  ['a corner of 120 degrees', { roof: slantedShed, edgeIds: NORTH_WEST }],
  [
    'a corner of a 200 mm wall and a 114 mm wall',
    { roof: squareShed, layout: { thickness: { north: THIN_WALL_MM } }, edgeIds: NORTH_EAST },
  ],
]

const wallsOfNode = (node: RoofSceneNode): Triangle[] =>
  trianglesOf(buildGableWalls(node, new NeutralMaterialProvider(), undefined))

function cornerOn({ roof, layout, edgeIds }: CornerCase) {
  const node = nodeOnWalls(roof(), layout)
  return { triangles: wallsOfNode(node), meeting: meetingOf(node, edgeIds) }
}

/** The square shed beside a gable roof over the rectangle, which raises the walls under it. */
function shedBeside(southWest: Point, northEast: Point): RoofSceneNode {
  const beside = rectangleRoof('beside', { southWest, northEast }, [
    'eave',
    'gable',
    'eave',
    'gable',
  ])
  const shed = squareShed()
  const project = oneStory([shed, beside])
  const placed = placedOf(project, shed.id)
  const joined = { placed, others: othersOf(placedRoofBodies(project), placed) }
  return roofSceneNode(shed, floorUnder(shed), joined)
}

/** At the north-east corner the east wall stands 1000 higher than the north wall. */
const eastRaised = (): RoofSceneNode => shedBeside({ x: 10000, y: 4000 }, { x: 14000, y: 8000 })

/** At the north-east corner the roof beside raises both walls to 3700. */
const bothRaised = (): RoofSceneNode => shedBeside({ x: 8000, y: 4000 }, { x: 14000, y: 9000 })

describe('two gable walls that meet at a corner', () => {
  it.each<[string, () => RoofSceneNode]>([
    ['a square shed, walls centered on the outline', () => nodeOnWalls(squareShed())],
    ['a square shed, walls inside the outline', () => nodeOnWalls(squareShed(), { inside: true })],
    ['a shed with corners of 60 and 120 degrees', () => nodeOnWalls(slantedShed())],
    [
      'a shed with a thinner high wall',
      () => nodeOnWalls(squareShed(), { thickness: { north: THIN_WALL_MM } }),
    ],
    ['a shed whose corner another roof raises', bothRaised],
    ['a shed where another roof raises one wall at the corner', eastRaised],
    ['a wall that a hip line divides 100 mm from the corner', () => nodeOnWalls(hipBesideCorner())],
  ])('draw no plane twice on %s', (_case, node) => {
    const triangles = wallsOfNode(node())

    expect(coplanarOverlaps(triangles)).toEqual([])
  })

  it.each(CORNERS)('end each face where it crosses the other wall at %s', (_case, corner) => {
    const { triangles, meeting } = cornerOn(corner)

    const ends = faceEnds(triangles, meeting)

    expect(ends.found).toEqual(ends.expected)
    expect(unreachedEnds(triangles, meeting)).toEqual([])
    expect(spotsPastTheMiter(triangles, meeting)).toEqual([])
  })

  it.each(CORNERS)('are each closed on the miter up to the roof at %s', (_case, corner) => {
    const { triangles, meeting } = cornerOn(corner)

    const cover = miterCover(triangles, meeting)

    expect(uprightFacesAcross(triangles, meeting)).toEqual([])
    expect(cover.found).toEqual(cover.expected)
  })
})

/** The distinct vertices of one face of a wall that satisfy the test, by name. */
function faceSpots(
  triangles: readonly Triangle[],
  face: { edgeId: string; side: string },
  keep: (point: Point) => boolean,
): string[] {
  const spots = triangles
    .filter((each) => each.edgeId === face.edgeId && each.side === face.side)
    .flatMap((each) => each.corners)
    .filter(keep)
  return [...new Set(spots.map(spotName))].sort()
}

describe('two gable walls that start at different heights at a corner', () => {
  it('run to the miter, each from its own bottom', () => {
    const node = eastRaised()
    const triangles = wallsOfNode(node)

    const spotsOf = (edgeId: string, side: string, keep: (point: Point) => boolean): string[] =>
      faceSpots(triangles, { edgeId, side }, keep)
    const pastTheOutline = (point: Point): boolean => point.y > 6000
    const northEnd = (point: Point): boolean => point.y > 6000 - WALL_MM
    const eastEnd = (point: Point): boolean => point.x > 10000 - WALL_MM
    expect(spotsOf('east', 'outside', pastTheOutline)).toEqual([
      '10100,6100,3650',
      '10100,6100,5750',
    ])
    expect(spotsOf('east', 'inside', northEnd)).toEqual(['9900,5900,3650', '9900,5900,5650'])
    expect(spotsOf('north', 'outside', eastEnd)).toEqual(['10100,6100,2700', '10100,6100,5750'])
    expect(spotsOf('north', 'inside', eastEnd)).toEqual(['9900,5900,2700', '9900,5900,5650'])
    expect(spotsPastTheMiter(triangles, meetingOf(node, NORTH_EAST))).toEqual([])
  })

  it.each<[string, Point, string]>([
    ['outside the outline, north of the miter', { x: 10025, y: 6075 }, 'north'],
    ['outside the outline, east of the miter', { x: 10075, y: 6025 }, 'east'],
    ['inside the outline, north of the miter', { x: 9925, y: 5975 }, 'north'],
    ['inside the outline, east of the miter', { x: 9975, y: 5925 }, 'east'],
  ])('have the top of one wall over the corner %s', (_case, point, owner) => {
    const triangles = wallsOfNode(eastRaised())

    expect(topOwnersAt(triangles, point)).toEqual([owner])
  })
})

describe('a gable wall end where no miter is called for', () => {
  it.each<[string, string, string[]]>([
    ['east', 'outside', ['10100,0,2700']],
    ['east', 'inside', ['9900,0,2700']],
    ['west', 'outside', ['-100,0,2700']],
    ['west', 'inside', ['100,0,2700']],
  ])('stays square at the eave, %s wall %s face', (edgeId, side, expected) => {
    const triangles = wallsOfNode(nodeOnWalls(squareShed()))

    expect(faceSpots(triangles, { edgeId, side }, (point) => point.y < WALL_MM)).toEqual(expected)
  })

  it('leaves the walls of a plain gable roof where they were', () => {
    const node = nodeOnWalls(sampleRoof(GABLE_KINDS))

    const group = buildGableWalls(node, new NeutralMaterialProvider(), undefined)

    const prism = (xs: number[], ends: string[]): string[] =>
      xs.flatMap((x) => ends.map((end) => `${x},${end}`)).sort()
    const halves = [
      ['0,2700', '3000,2700', '3000,4200'],
      ['3000,2700', '3000,4200', '6000,2700'],
    ]
    const expected = [
      [9900, 10100],
      [-100, 100],
    ].flatMap((xs) => halves.map((ends) => prism(xs, ends)))
    expect(meshesOf(group).map(cornersOf).sort()).toEqual(expected.sort())
  })
})

describe('the end faces of two gable walls at a corner', () => {
  it('stand on the roof that raises both walls alike, along the whole miter', () => {
    const node = bothRaised()

    const closing = onMiter(wallsOfNode(node), meetingOf(node, NORTH_EAST))

    const spotsOf = (edgeId: string): string[] =>
      [
        ...new Set(
          closing.filter((each) => each.edgeId === edgeId).flatMap((e) => e.corners.map(spotName)),
        ),
      ].sort()
    const expected = ['10100,6100,3750', '10100,6100,5750', '9900,5900,3650', '9900,5900,5650']
    expect(spotsOf('east')).toEqual(expected)
    expect(spotsOf('north')).toEqual(expected)
  })

  it.each(CORNERS)('face away from their own wall on the miter at %s', (_case, corner) => {
    const { triangles, meeting } = cornerOn(corner)

    const closing = onMiter(triangles, meeting)

    expect(closing.length).toBeGreaterThan(0)
    expect(facingTheirOwnWall(closing, meeting)).toEqual([])
  })

  it.each<[string, () => RoofSceneNode]>([
    ['both walls', bothRaised],
    ['one wall', eastRaised],
  ])('face away from their own wall on the miter where another roof raises %s', (_case, raised) => {
    const node = raised()
    const meeting = meetingOf(node, NORTH_EAST)

    const closing = onMiter(wallsOfNode(node), meeting)

    expect(closing.length).toBeGreaterThan(0)
    expect(facingTheirOwnWall(closing, meeting)).toEqual([])
  })

  it('look north-west from the east wall and south-east from the north wall of a shed', () => {
    const { triangles, meeting } = cornerOn({ roof: squareShed, edgeIds: NORTH_EAST })

    const facings = onMiter(triangles, meeting).map(planFacing)

    expect([...new Set(facings)].sort()).toEqual(['east -1,1', 'north 1,-1'])
  })
})

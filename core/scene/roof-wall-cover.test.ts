import { describe, expect, it } from 'vitest'
import { createFloor } from '../model/factories'
import type { Floor, Point } from '../model/types'
import { wrapAroundPorch } from '../porch/porch-inside-corner-samples-test-support'
import { SAMPLE_PORCH_CONTEXT, samplePorch } from '../porch/porch-samples-test-support'
import { crossGableRoof, mainRoof, oneStory } from '../roof/joined-roof-samples-test-support'
import { atHeight, type RoofPoint } from '../roof/roof-body'
import { gutteredHipRoof } from '../roof/roof-gutter-samples-test-support'
import { GABLE_KINDS, HIP_KINDS, sampleRoof } from '../roof/roof-samples-test-support'
import {
  MANSARD_BREAK_HEIGHT_MM,
  MANSARD_PLATE_HEIGHT_MM,
  mansardDeckRoof,
  mansardRoof,
} from '../roof/two-plane-roof-samples-test-support'
import { nodesOf } from './nodes-of'
import { projectOf } from './overlapping-roof-bodies-test-support'
import { roofOfPorchBeside } from './porch-roof-node-test-support'
import { porchSceneNode } from './porch-scene-node'
import { roofKind } from './roof-kind'
import { roofSceneNode, type RoofSceneNode } from './roof-scene-node'
import { deriveSceneGraph } from './scene-graph'

type Cover = readonly (readonly RoofPoint[])[]

const UPPER_ELEVATION_MM = 3000
const CEILING_MM = 2700
const GUTTER_CEILING_MM = 3000

function floorAt(elevation: number, defaultCeilingHeight: number): Floor {
  return createFloor('Upper', { id: 'f1', elevation, defaultCeilingHeight })
}

const upperFloor = floorAt(UPPER_ELEVATION_MM, CEILING_MM)

function coverOf(node: RoofSceneNode | undefined): Cover {
  if (node?.wallCover === undefined) throw new Error(`no wall cover on ${node?.id ?? 'no node'}`)
  return node.wallCover
}

function drawnRoofing(node: RoofSceneNode): Cover {
  return node.planes.flatMap((plane) => plane.pieces)
}

function troughFloors(node: RoofSceneNode): Cover {
  return node.gutters.floors.map((floor) =>
    floor.corners.map((corner) => atHeight(corner, floor.height)),
  )
}

/** The same text for the same pieces, whatever the order of the pieces or of their corners. */
function keysOf(pieces: Cover): string[] {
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
function heightsOver(cover: Cover, point: Point): number[] {
  return cover.filter((piece) => holds(piece, point)).map((piece) => heightIn(piece, point))
}

describe('the wall cover of a roof node', () => {
  it.each([
    ['hip', sampleRoof(HIP_KINDS)],
    ['gable', sampleRoof(GABLE_KINDS)],
    ['mansard', mansardRoof()],
    ['mansard deck', mansardDeckRoof()],
  ])('is the drawn roofing of a %s roof, with no eave trim or gable wall in it', (_, roof) => {
    const node = roofSceneNode(roof, upperFloor)

    expect(keysOf(coverOf(node))).toEqual(keysOf(drawnRoofing(node)))
  })

  it('holds the level deck of a mansard at the break height above the plate', () => {
    const node = roofSceneNode(mansardDeckRoof(), upperFloor)

    expect(heightsOver(coverOf(node), { x: 3100, y: 2900 })).toEqual([
      MANSARD_PLATE_HEIGHT_MM + MANSARD_BREAK_HEIGHT_MM,
    ])
  })

  it('has heights above the host floor, from the eave line to the ridge', () => {
    const node = roofSceneNode(mainRoof(), upperFloor)

    const heights = coverOf(node).flatMap((piece) => piece.map((corner) => corner.height))

    expect([Math.min(...heights), Math.max(...heights)]).toEqual([2500, 4200])
  })

  it('leaves out the part of a joined roof that lies inside another roof body', () => {
    const graph = deriveSceneGraph(projectOf(oneStory([mainRoof(), crossGableRoof()])))
    const [main, gable] = nodesOf(graph, roofKind)

    // Under the cross gable, the main south plane at 2950 is inside the gable body.
    expect(heightsOver(coverOf(main), { x: 4900, y: 500 })).toEqual([])
    expect(heightsOver(coverOf(gable), { x: 4900, y: 500 })).toEqual([3650])
    expect(heightsOver(coverOf(main), { x: 1000, y: 500 })).toEqual([2950])
  })

  it('holds the floor of a box gutter trough, below the roofing beside it', () => {
    const node = roofSceneNode(gutteredHipRoof(), floorAt(0, GUTTER_CEILING_MM))

    const cover = coverOf(node)

    expect(keysOf(cover)).toEqual(keysOf([...drawnRoofing(node), ...troughFloors(node)]))
    expect(heightsOver(cover, { x: 5000, y: -300 })).toEqual([2675])
    expect(heightsOver(cover, { x: 5000, y: -100 })).toEqual([2950])
  })

  it.each([
    ['one body', samplePorch()],
    ['the bodies around an inside corner', wrapAroundPorch()],
  ])('covers the drawn roofing of a porch roof of %s', (_, porch) => {
    const node = porchSceneNode(porch, {
      floor: floorAt(0, SAMPLE_PORCH_CONTEXT.floor.defaultCeilingHeight),
      gradeElevation: SAMPLE_PORCH_CONTEXT.gradeElevation,
    })

    const roof = node.roof as RoofSceneNode

    expect(keysOf(coverOf(roof))).toEqual(keysOf(drawnRoofing(roof)))
  })

  it('covers a porch roof that runs on over the roof of the house, past the wall line', () => {
    const roof = roofOfPorchBeside([mainRoof()], wrapAroundPorch())

    const cover = coverOf(roof)

    expect(keysOf(cover)).toEqual(keysOf(drawnRoofing(roof)))
    expect(heightsOver(cover, { x: 4000, y: 400 })).toEqual([3000])
  })
})

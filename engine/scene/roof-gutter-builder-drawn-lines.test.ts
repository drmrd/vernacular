import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import type { RoofSceneNode } from '../../core'
import {
  gutteredGableRoof,
  gutteredLeanToRoof,
  HOUSE_GUTTER,
  hipRoofWithGutters,
} from '../../core/roof/roof-gutter-samples-test-support'
import { gutteredRoofNode } from './roof-gutter-node-test-support'
import {
  drawnLinesOf,
  eaveEndPlanesOf,
  fasciaPlanesOf,
  inScene,
  liesIn,
  LINING_CASES,
  SHARED_MM,
  TWO_MITERED_GUTTERS,
  writtenLine,
  type LineEnds,
} from './roof-gutter-edge-lines-test-support'

/**
 * A line this near behind a fascia can still show through it, as dots. The edge overlay has no
 * depth bias. The likely cause is that a line pixel takes its depth from the line, while the fascia
 * at that pixel can lie a little farther away.
 */
const BEHIND_FASCIA_MM = 5
/** How far a drawn line may stand from the edge of the lining part that it shows. */
const NEAR_MM = 3
/** Where along an edge a drawn line is looked for. */
const ALONG = [0, 0.25, 0.5, 0.75, 1]
/** The same places without the two ends, where the lines of other edges meet this one. */
const INSIDE = ALONG.slice(1, -1)

type TroughEnd = RoofSceneNode['gutters']['ends'][number]

const LEAN_TO_CASE = {
  gutters: 'gutters that stop against a wall',
  node: gutteredRoofNode(gutteredLeanToRoof()),
}

const HIP_AND_WALL_END_CASES = [
  {
    gutters: 'one gutter stops at two hips',
    node: gutteredRoofNode(hipRoofWithGutters({ south: HOUSE_GUTTER })),
  },
  { gutters: 'two mitered gutters stop at hips', node: gutteredRoofNode(TWO_MITERED_GUTTERS) },
  LEAN_TO_CASE,
]

const isNearSegment = (point: THREE.Vector3, [from, to]: LineEnds): boolean =>
  new THREE.Line3(from, to)
    .closestPointToPoint(point, true, new THREE.Vector3())
    .distanceTo(point) < NEAR_MM

/** The edges that no drawn line covers from one end to the other. */
function undrawn(edges: readonly LineEnds[], lines: readonly LineEnds[]): string[] {
  const isDrawnAt = (point: THREE.Vector3): boolean =>
    lines.some((line) => isNearSegment(point, line))
  return edges
    .filter(([from, to]) => !ALONG.every((at) => isDrawnAt(from.clone().lerp(to, at))))
    .map(writtenLine)
}

/** The edge that the two floors of an open miter share. */
function miterFloorEdges({ gutters }: RoofSceneNode): LineEnds[] {
  return gutters.floors.flatMap((floor, at) =>
    gutters.floors.slice(at + 1).flatMap((other) => {
      const shared = floor.corners.filter((corner) =>
        other.corners.some((near) => Math.hypot(corner.x - near.x, corner.y - near.y) < SHARED_MM),
      )
      const [from, to] = shared.map((corner) => inScene(corner, floor.height))
      return from === undefined || to === undefined ? [] : [[from, to] as const]
    }),
  )
}

/** The top of each back side, where the trough meets the roof. */
const backTopsOf = ({ gutters }: RoofSceneNode): LineEnds[] =>
  gutters.sides
    .filter((side) => side.kind === 'back')
    .map(({ from, to, top }) => [inScene(from, top), inScene(to, top)])

/** The sloped top of one trough end, and the upright corner where it meets the back side. */
function endRimOf(node: RoofSceneNode, { corners }: TroughEnd) {
  const floorHeight = node.gutters.floors[0]!.height
  const [backTop, eaveTop] = corners
    .filter((corner) => corner.height > floorHeight + SHARED_MM)
    .sort((a, b) => b.height - a.height)
    .map((corner) => inScene(corner, corner.height))
  const backFloor = new THREE.Vector3(backTop!.x, floorHeight, backTop!.z)
  const top: LineEnds = [eaveTop!, backTop!]
  const backCorner: LineEnds = [backFloor, backTop!]
  return { top, backCorner }
}

/** True when the trough stops on the rake's outset line, where the eave box has its end face. */
function isAtRake(node: RoofSceneNode, { corners }: TroughEnd): boolean {
  return eaveEndPlanesOf(node).some((rake) =>
    liesIn([inScene(corners[0], 0), inScene(corners[1], 0)], rake),
  )
}

describe.each([...LINING_CASES, LEAN_TO_CASE])(
  'the lines drawn on the lining of $gutters',
  ({ node }) => {
    const lines = drawnLinesOf(node)

    it('leave the floor bare, except along an open miter', () => {
      const floorHeight = node.gutters.floors[0]!.height
      const miters = miterFloorEdges(node)
      const isOnMiter = (line: LineEnds): boolean =>
        miters.some((miter) => line.every((end) => isNearSegment(end, miter)))
      const onFloor = lines.filter((line) =>
        line.every((end) => Math.abs(end.y - floorHeight) < SHARED_MM),
      )

      expect(onFloor.filter((line) => !isOnMiter(line)).map(writtenLine)).toEqual([])
    })

    it('leave out the front of each trough, just behind its fascia', () => {
      const fascias = fasciaPlanesOf(node)
      const alongFront = fascias.flatMap((fascia) =>
        lines
          .filter((line) => liesIn(line, fascia, BEHIND_FASCIA_MM))
          .map((line) => `${fascia.name} ${writtenLine(line)}`),
      )

      expect(fascias.length).toBeGreaterThan(0)
      expect(alongFront).toEqual([])
    })

    it('keep the top of each back side, where it meets the roof', () => {
      const backTops = backTopsOf(node)

      expect(backTops.length).toBeGreaterThan(0)
      expect(undrawn(backTops, lines)).toEqual([])
    })

    it('keep the sloped top of each trough end', () => {
      const tops = node.gutters.ends.map((end) => endRimOf(node, end).top)

      expect(tops.length).toBeGreaterThan(0)
      expect(undrawn(tops, lines)).toEqual([])
    })
  },
)

describe.each(HIP_AND_WALL_END_CASES)('the lines drawn where $gutters', ({ node }) => {
  it('keep the back corner of each closed end', () => {
    const corners = node.gutters.ends.map((end) => endRimOf(node, end).backCorner)

    expect(node.gutters.ends.filter((end) => isAtRake(node, end))).toEqual([])
    expect(corners.length).toBeGreaterThan(0)
    expect(undrawn(corners, drawnLinesOf(node))).toEqual([])
  })
})

describe('the lines drawn where gutters stop at gable rakes', () => {
  const node = gutteredRoofNode(gutteredGableRoof())

  it('do not run up the back corner of any trough end', () => {
    const lines = drawnLinesOf(node)
    const rakeEnds = node.gutters.ends.filter((end) => isAtRake(node, end))
    const drawnCorners = rakeEnds
      .map((end) => endRimOf(node, end).backCorner)
      .filter(([from, to]) =>
        INSIDE.some((at) => lines.some((line) => isNearSegment(from.clone().lerp(to, at), line))),
      )

    expect(rakeEnds).toHaveLength(4)
    expect(drawnCorners.map(writtenLine)).toEqual([])
  })
})

describe('the lines drawn on an open miter', () => {
  const node = gutteredRoofNode(TWO_MITERED_GUTTERS)

  it('run across the floor and up the corner of the back sides', () => {
    const miters = miterFloorEdges(node)
    const fascias = fasciaPlanesOf(node)
    const backTop = node.gutters.sides.find((side) => side.kind === 'back')!.top
    const isBack = (point: THREE.Vector3): boolean =>
      fascias.every((fascia) => Math.abs(fascia.plane.distanceToPoint(point)) > BEHIND_FASCIA_MM)
    const corners = miters.map((miter): LineEnds => {
      const back = miter.find(isBack)!
      return [back, new THREE.Vector3(back.x, backTop, back.z)]
    })

    expect(miters).toHaveLength(1)
    expect(undrawn([...miters, ...corners], drawnLinesOf(node))).toEqual([])
  })
})

import { expect } from 'vitest'
import type { Porch } from '../model/porch'
import type { Roof } from '../model/roof'
import type { Point } from '../model/types'
import { distanceToSegment } from '../roof/roof-face-test-support'
import { totalArea } from '../roof/joined-roof-samples-test-support'
import { createElementKindRegistry } from '../elements/element-kind'
import { nodesOf } from './nodes-of'
import { porchKind } from './porch-kind'
import { projectOf } from './porch-reuse-test-support'
import { roofKind } from './roof-kind'
import type { RoofSceneNode } from './roof-scene-node'
import { createSceneGraphDeriver } from './scene-graph-deriver'

const registry = createElementKindRegistry([roofKind, porchKind])
const AREA_TOLERANCE_MM2 = 1
const NEAR_MM = 1

/** The roof node of a porch on a floor with the given roofs, as the scene graph derives it. */
export function roofOfPorchBeside(roofs: Roof[], porch: Porch): RoofSceneNode {
  const graph = createSceneGraphDeriver(registry).derive(projectOf(roofs, [porch]))
  const node = nodesOf(graph, porchKind).find((candidate) => candidate.id === `porch:${porch.id}`)
  expect(node?.roof, `the roof node of ${porch.id}`).toBeDefined()
  return node!.roof!
}

/** The roof node of a porch alone on a floor, as the scene graph derives it. */
export function roofOfAlonePorch(porch: Porch): RoofSceneNode {
  return roofOfPorchBeside([], porch)
}

/** The area in plan of the planes along the given edges, added up. */
export function planeAreaOf(roof: RoofSceneNode, edgeIds: readonly string[]): number {
  return totalArea(
    roof.planes
      .filter((plane) => plane.edgeId !== undefined && edgeIds.includes(plane.edgeId))
      .flatMap((plane) => plane.pieces.map((piece) => [...piece])),
  )
}

/** The planes along the given edges are one plane each, all of them, and no others. */
export function expectPlaneEdges(roof: RoofSceneNode, edgeIds: readonly string[]): void {
  expect(roof.planes.map((plane) => plane.edgeId).sort()).toStrictEqual([...edgeIds].sort())
}

export function expectAreaOf(actual: number, expectedMm2: number): void {
  expect(Math.abs(actual - expectedMm2)).toBeLessThan(AREA_TOLERANCE_MM2)
}

/** The heights at both ends of every abutment line that passes within a millimeter of the point. */
export function abutmentHeightsThrough(roof: RoofSceneNode, point: Point): number[] {
  return roof.lines
    .filter(
      ({ kind, from, to }) => kind === 'abutment' && distanceToSegment(point, from, to) <= NEAR_MM,
    )
    .flatMap(({ from, to }) => [from.height, to.height])
}

/** Whether a fascia of the roof passes within a millimeter of the point in plan. */
export function fasciaThrough(roof: RoofSceneNode, point: Point): boolean {
  return roof.fascias.some(({ from, to }) => distanceToSegment(point, from, to) <= NEAR_MM)
}

/** Whether a piece of the plane along the edge holds the point in plan, edges included. */
export function planeHolds(roof: RoofSceneNode, edgeId: string, point: Point): boolean {
  return roof.planes
    .filter((plane) => plane.edgeId === edgeId)
    .some((plane) =>
      plane.pieces.some((piece) => {
        const signs = piece.map((from, index) => {
          const to = piece[(index + 1) % piece.length] ?? from
          return (to.x - from.x) * (point.y - from.y) - (to.y - from.y) * (point.x - from.x)
        })
        return signs.every((sign) => sign >= -NEAR_MM) || signs.every((sign) => sign <= NEAR_MM)
      }),
    )
}

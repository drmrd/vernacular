import { expect } from 'vitest'
import { createFloor, createWall } from '../model/factories'
import type { Porch } from '../model/porch'
import type { Roof, RoofEdgeKind } from '../model/roof'
import type { Floor, Point, Project, Wall } from '../model/types'
import { SAMPLE_PORCH_CONTEXT } from '../porch/porch-samples-test-support'
import { createRoof } from '../roof/create-roof'
import { nodesOf } from './nodes-of'
import { porchKind } from './porch-kind'
import { porchNodeOfId, projectOf } from './porch-reuse-test-support'
import { porchSceneNode } from './porch-scene-node'
import { roofSceneNode, type RoofSceneNode } from './roof-scene-node'
import { coverOf, heightsOver, type Cover } from './roof-wall-cover-test-support'
import { deriveSceneGraph } from './scene-graph'

export const WIDTH_MM = 6000
export const DEPTH_MM = 2000
export const STORY_MM = 3000
const WALL_THICKNESS_MM = 200

type AbuttingSide = 'north' | 'south'

/** A lean-to 6 m by 2 m, gabled at its ends, with its one eave opposite the abutting side. */
export function leanTo(abutting: AbuttingSide): Roof {
  const south: RoofEdgeKind = abutting === 'south' ? 'abutting' : 'eave'
  const north: RoofEdgeKind = abutting === 'north' ? 'abutting' : 'eave'
  return createRoof({
    id: 'lean-to',
    edges: [
      { id: 'south', start: { x: 0, y: 0 }, kind: south },
      { id: 'east', start: { x: WIDTH_MM, y: 0 }, kind: 'gable' },
      { id: 'north', start: { x: WIDTH_MM, y: DEPTH_MM }, kind: north },
      { id: 'west', start: { x: 0, y: DEPTH_MM }, kind: 'gable' },
    ],
    pitch: 0.5,
    overhang: 0,
    rakeOverhang: 0,
    plateHeight: 2400,
  })
}

export function wall(from: Point, to: Point, thickness = WALL_THICKNESS_MM): Wall {
  return createWall(from, to, { id: `${from.x},${from.y} to ${to.x},${to.y}`, thickness })
}

/** A wall along the whole 6 m, with its center line on the given y. */
export function wallAlong(y: number, thickness = WALL_THICKNESS_MM): Wall {
  return wall({ x: 0, y }, { x: WIDTH_MM, y }, thickness)
}

function floorWith(walls: Wall[]): Floor {
  return createFloor('Ground', { id: 'ground', walls })
}

export function roofBeside(roof: Roof, walls: Wall[]): RoofSceneNode {
  return roofSceneNode(roof, floorWith(walls))
}

export function porchRoofBeside(porch: Porch, walls: Wall[]): Cover {
  const { gradeElevation } = SAMPLE_PORCH_CONTEXT
  return coverOf(porchSceneNode(porch, { floor: floorWith(walls), gradeElevation }).roof)
}

export function withWalls(project: Project, walls: Wall[]): Project {
  return { ...project, floors: project.floors.map((floor) => ({ ...floor, walls })) }
}

/** The same roof or porch, moved north by that many millimeters. */
export function movedNorth<Shape extends { outline: readonly { start: Point }[] }>(
  shape: Shape,
  by: number,
): Shape {
  const outline = shape.outline.map((edge) => ({
    ...edge,
    start: { x: edge.start.x, y: edge.start.y + by },
  }))
  return { ...shape, outline }
}

/** The roof node of a porch in a building of those floors. */
export function porchRoofInFloors(floors: Floor[], porchId: string): RoofSceneNode {
  const graph = deriveSceneGraph({ ...projectOf([], []), floors })
  const { roof } = porchNodeOfId(nodesOf(graph, porchKind), porchId)
  if (roof === undefined) throw new Error(`the porch ${porchId} has no roof node`)
  return roof
}

/** The roof node of a porch on a one-story house with that roof or those roofs, and those walls. */
export function porchRoofOnHouse(house: Roof | Roof[], porch: Porch, walls: Wall[]): RoofSceneNode {
  const { floors } = withWalls(projectOf([house].flat(), [porch]), walls)
  return porchRoofInFloors(floors, porch.id)
}

/** The least and greatest y that any piece reaches. */
export function reachOf(cover: Cover): [number, number] {
  const ys = cover.flatMap((piece) => piece.map((corner) => corner.y))
  return [Math.min(...ys), Math.max(...ys)]
}

export function expectUncovered(cover: Cover, points: Point[]): void {
  expect(points.map((point) => heightsOver(cover, point))).toEqual(points.map(() => []))
}

export function expectCovered(cover: Cover, points: Point[]): void {
  expect(points.filter((point) => heightsOver(cover, point).length === 0)).toEqual([])
}

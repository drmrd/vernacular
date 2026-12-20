import { describe, expect, it } from 'vitest'
import {
  floorStoryCover,
  nodesOf,
  pointInPolygon,
  roofKind,
  roomKind,
  type Point,
  type Roof,
  type RoofSceneNode,
} from '../../core'
import { edgeCourtyardProject } from './edge-courtyard-harness-fixtures'
import { HARNESS_FIXTURES } from './harness-fixtures'

const SCENE = HARNESS_FIXTURES['edge-courtyard-roof']
const GROUND_FLOOR_ID = 'ground'
const VICTORIAN_PITCH = 0.75
const VICTORIAN_OVERHANG_MM = 400
const YARD_CENTER: Point = { x: 4000, y: 8000 }
const YARD_NORTH_WALL_CENTER: Point = { x: 4000, y: 10_000 }
const HOUSE_BACK_OUTER_FACE_MM = 6100
const HOUSE_FRONT_WALL_OUTER_FACE_MM = -100
const POSITION_TOLERANCE_MM = 1

function cornerSet(points: readonly Point[]): Point[] {
  return points
    .map((point) => ({ x: point.x + 0, y: point.y + 0 }))
    .sort((a, b) => a.x - b.x || a.y - b.y)
}

function outlinesOf(roofs: readonly Roof[]): unknown[] {
  return roofs.map((roof) => roof.outline.map(({ start, kind }) => ({ start, kind })))
}

function onlyRoofNode(): RoofSceneNode {
  const nodes = nodesOf(SCENE, roofKind)
  expect(nodes).toHaveLength(1)
  return nodes[0] as RoofSceneNode
}

describe('the edge courtyard house of the scene harness', () => {
  it('holds exactly one roof, an all-eave hip over the outer faces of the house rooms', () => {
    const roofs = edgeCourtyardProject().floors.find((floor) => floor.id === GROUND_FLOOR_ID)?.roofs
    expect(roofs).toHaveLength(1)
    const roof = roofs?.[0]
    expect(cornerSet(roof?.outline.map((edge) => edge.start) ?? [])).toEqual(
      cornerSet([
        { x: -100, y: -100 },
        { x: 8100, y: -100 },
        { x: 8100, y: 6100 },
        { x: -100, y: 6100 },
      ]),
    )
    expect(roof?.outline.map((edge) => edge.kind)).toEqual(['eave', 'eave', 'eave', 'eave'])
    expect(roof?.pitch).toBe(VICTORIAN_PITCH)
    expect(roof?.overhang).toBe(VICTORIAN_OVERHANG_MM)
  })

  it('roofs the project with the cover of its floor, so the scene shows the real cover output', () => {
    const project = edgeCourtyardProject()
    const bare = { ...project, floors: project.floors.map((floor) => ({ ...floor, roofs: [] })) }
    const cover = floorStoryCover(bare, GROUND_FLOOR_ID)

    expect(outlinesOf('roofs' in cover ? cover.roofs : [])).toEqual(
      outlinesOf(project.floors.find((floor) => floor.id === GROUND_FLOOR_ID)?.roofs ?? []),
    )
  })

  it('draws one roof node whose eave stops one overhang past the back face of the house', () => {
    const footprint = onlyRoofNode().footprint
    const ys = footprint.map((point) => point.y)
    expect(Math.max(...ys)).toBeCloseTo(HOUSE_BACK_OUTER_FACE_MM + VICTORIAN_OVERHANG_MM, 0)
    expect(Math.min(...ys)).toBeCloseTo(HOUSE_FRONT_WALL_OUTER_FACE_MM - VICTORIAN_OVERHANG_MM, 0)
  })

  it('leaves the yard and its north garden wall bare, with no roof plane past the overhang', () => {
    const node = onlyRoofNode()
    expect(pointInPolygon(YARD_CENTER, node.footprint)).toBe(false)
    expect(pointInPolygon(YARD_NORTH_WALL_CENTER, node.footprint)).toBe(false)
    const planeYs = node.planes.flatMap((plane) => plane.pieces.flat().map((point) => point.y))
    expect(Math.max(...planeYs)).toBeLessThanOrEqual(
      HOUSE_BACK_OUTER_FACE_MM + VICTORIAN_OVERHANG_MM + POSITION_TOLERANCE_MM,
    )
  })

  it('carries the yard as a room open to the sky', () => {
    const yard = nodesOf(SCENE, roomKind).find((room) => pointInPolygon(YARD_CENTER, room.polygon))
    expect(yard?.openToSky).toBe(true)
  })
})

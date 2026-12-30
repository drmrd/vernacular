import { describe, expect, it } from 'vitest'
import { DEFAULT_WALL_THICKNESS_MM, createFloor, createWall } from '../model/factories'
import type { Porch } from '../model/porch'
import type { Floor } from '../model/types'
import { porchRoof } from '../porch/porch-roof'
import { SAMPLE_PORCH_CONTEXT, samplePorch } from '../porch/porch-samples-test-support'
import { porchRoofNode } from './porch-roof-node'
import { wallOf } from './roof-gable-wall-parts-test-support'
import { type RoofSceneNode, roofSceneNode } from './roof-scene-node'

const PORCH_ID = 'porch-sample'
const HOUSE_WALL_THICKNESS_MM = 300
const GABLE_WALL_COUNT = 2

function floorWith(walls: Floor['walls']): Floor {
  return createFloor('Ground', {
    id: 'floor-1',
    elevation: SAMPLE_PORCH_CONTEXT.floor.elevation,
    defaultCeilingHeight: SAMPLE_PORCH_CONTEXT.floor.defaultCeilingHeight,
    walls,
  })
}

function gabled(): Porch {
  const porch = samplePorch()
  return {
    ...porch,
    outline: porch.outline.map((edge) =>
      edge.id === 'east' || edge.id === 'west' ? { ...edge, roofEdge: 'gable' as const } : edge,
    ),
  }
}

function plainNodeOf(porch: Porch, floor: Floor): RoofSceneNode {
  const roof = porchRoof(porch)
  if (roof === undefined) throw new Error('the porch has no roof')
  return roofSceneNode(roof, floor)
}

function roofNodeOf(porch: Porch, floor: Floor): RoofSceneNode {
  const node = porchRoofNode(porch, floor)
  if (node === undefined) throw new Error('the porch has no roof node')
  return node
}

describe('the roof node of a porch', () => {
  const floor = floorWith([])
  const trim = { kind: 'porch-part', porchId: PORCH_ID, part: 'trim' }

  it('paints each plane as a porch roof plane that falls back to the whole roof', () => {
    const node = roofNodeOf(samplePorch(), floor)
    const plain = plainNodeOf(samplePorch(), floor)

    expect(node.planes).toHaveLength(3)
    node.planes.forEach((plane, index) => {
      const expected = plain.planes[index]
      expect(plane.surface).toEqual({ kind: 'porch-roof', porchId: PORCH_ID, edgeId: plane.edgeId })
      expect(plane.fallbackSurface).toEqual({ kind: 'porch-roof', porchId: PORCH_ID })
      expect(plane.edgeId).toBe(expected?.edgeId)
      expect(plane.frame).toEqual(expected?.frame)
      expect(plane.pieces).toEqual(expected?.pieces)
    })
  })

  it('paints the trim as the trim part of the porch and keeps the plain eaves and heights', () => {
    const node = roofNodeOf(samplePorch(), floor)
    const plain = plainNodeOf(samplePorch(), floor)

    expect(node.trimSurface).toEqual(trim)
    expect(node.eaveEnds).toEqual(plain.eaveEnds)
    expect(node.soffits).toEqual(plain.soffits)
    expect(node.fascias).toEqual(plain.fascias)
    expect(node.lines).toEqual(plain.lines)
    expect(node.plateHeight).toBe(plain.plateHeight)
    expect(node.top).toBe(plain.top)
  })

  it('paints both faces of a gable wall as the trim, with no wall or story cladding to fall back to', () => {
    const node = roofNodeOf(gabled(), floor)

    expect(node.gableWalls).toHaveLength(GABLE_WALL_COUNT)
    node.gableWalls.forEach((wall) => {
      expect(wall.outside).toEqual(trim)
      expect(wall.inside).toEqual(trim)
      expect(wall.outsideFallbacks).toEqual([])
    })
  })

  it.each([
    ['east', 1, -1],
    ['west', -1, 1],
  ] as const)(
    'frames each face of the %s porch gable its own way, with the porch trim on both',
    (edgeId, outsideY, insideY) => {
      const wall = wallOf(roofNodeOf(gabled(), floor), edgeId)

      expect(wall.frame.uAxis).toEqual({ x: 0, y: outsideY, height: 0 })
      expect(wall.insideFrame).toEqual({ ...wall.frame, uAxis: { x: 0, y: insideY, height: 0 } })
      expect([wall.outside, wall.inside]).toEqual([trim, trim])
    },
  )

  it('ignores a house wall under a gable edge', () => {
    const houseWall = createWall(
      { x: 6000, y: 0 },
      { x: 6000, y: 2400 },
      {
        thickness: HOUSE_WALL_THICKNESS_MM,
      },
    )

    const node = roofNodeOf(gabled(), floorWith([houseWall]))

    expect(node.gableWalls).toHaveLength(GABLE_WALL_COUNT)
    node.gableWalls.forEach((wall) => {
      expect(wall.thickness).toBe(DEFAULT_WALL_THICKNESS_MM)
      expect(wall.centerOffset).toBe(0)
      expect(wall.outsideFallbacks).toEqual([])
    })
  })

  it('keeps the ids of the porch and the floor', () => {
    const node = roofNodeOf(samplePorch(), floor)

    expect(node.id).toBe('porch:porch-sample')
    expect(node.roofId).toBe(PORCH_ID)
    expect(node.element).toEqual({ kind: 'porch', id: PORCH_ID })
    expect(node.floorId).toBe(floor.id)
  })

  it('gives no roof node for a porch with no roof', () => {
    const porch = samplePorch()
    delete porch.roof

    expect(porchRoofNode(porch, floor)).toBeUndefined()
  })

  it('gives no roof node for a porch that breaks a rule', () => {
    const porch = samplePorch()
    const broken = { ...porch, railing: { ...porch.railing, height: 0 } }

    expect(porchRoofNode(broken, floor)).toBeUndefined()
  })
})

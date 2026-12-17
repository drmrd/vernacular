import { describe, expect, it } from 'vitest'
import { snapToDerivedGrid } from '../geometry/tolerance'
import { createFloor } from '../model/factories'
import { deriveRoofGeometry } from '../roof/roof-geometry'
import { HIP_KINDS, sampleRoof } from '../roof/roof-samples-test-support'
import type { ElementSceneNode } from '../elements/element-scene-node'
import {
  isRoofSceneNode,
  roofSceneNode,
  ROOF_NODE_PREFIX,
  type RoofPlaneNode,
} from './roof-scene-node'
import type { SurfacePoint } from './surface-frame'

const CEILING_HEIGHT_MM = 2700
const FRAME_DIGITS = 6
const ROOF_ID = 'roof-sample'
const SLOPE_RUN = 2 / Math.sqrt(5)
const SLOPE_RISE = 1 / Math.sqrt(5)
const SOUTH_HIGHEST_CORNER_MM = 4200

const floor = createFloor('Ground', {
  id: 'f1',
  elevation: 0,
  defaultCeilingHeight: CEILING_HEIGHT_MM,
})
const roof = sampleRoof(HIP_KINDS)
const node = roofSceneNode(roof, floor)

function planeOf(edgeId: string): RoofPlaneNode {
  const plane = node.planes.find((candidate) => candidate.edgeId === edgeId)
  if (plane === undefined) throw new Error(`no plane for edge ${edgeId}`)
  return plane
}

function expectPoint(actual: SurfacePoint, expected: SurfacePoint): void {
  expect(actual.x).toBeCloseTo(expected.x, FRAME_DIGITS)
  expect(actual.y).toBeCloseTo(expected.y, FRAME_DIGITS)
  expect(actual.height).toBeCloseTo(expected.height, FRAME_DIGITS)
}

type Vector = Pick<SurfacePoint, 'x' | 'y' | 'height'>

function dotOf(a: Vector, b: Vector): number {
  return a.x * b.x + a.y * b.y + a.height * b.height
}

function minus(a: Vector, b: Vector): Vector {
  return { x: a.x - b.x, y: a.y - b.y, height: a.height - b.height }
}

function unitNormalOf(corners: readonly Vector[]): Vector {
  const [a, b, c] = corners
  if (a === undefined || b === undefined || c === undefined) {
    throw new Error('a piece needs at least three corners')
  }
  const p = minus(b, a)
  const q = minus(c, a)
  const cross = {
    x: p.y * q.height - p.height * q.y,
    y: p.height * q.x - p.x * q.height,
    height: p.x * q.y - p.y * q.x,
  }
  const length = Math.sqrt(dotOf(cross, cross))
  return { x: cross.x / length, y: cross.y / length, height: cross.height / length }
}

describe('roofSceneNode', () => {
  it('names the roof, its element, its floor, and its plate height', () => {
    expect(ROOF_NODE_PREFIX).toBe('roof:')
    expect(node).toMatchObject({
      id: 'roof:roof-sample',
      kind: 'roof',
      element: { kind: 'roof', id: ROOF_ID },
      floorId: 'f1',
      roofId: ROOF_ID,
      plateHeight: CEILING_HEIGHT_MM,
    })
  })

  it('has one plane for each edge, in the order of the faces of the derived geometry', () => {
    const faceEdges = deriveRoofGeometry(roof, floor).faces.map((face) => face.edgeId)

    const planeEdges = node.planes.map((plane) => plane.edgeId)

    expect(planeEdges).toEqual([...new Set(faceEdges)])
    expect([...planeEdges].sort()).toEqual(['east', 'north', 'south', 'west'])
  })

  it('names each plane by its own surface and falls back to the whole roof', () => {
    const south = planeOf('south')

    expect(south.surface).toEqual({ kind: 'roof-plane', roofId: ROOF_ID, edgeId: 'south' })
    expect(south.fallbackSurface).toEqual({ kind: 'roof-plane', roofId: ROOF_ID })
    expect(south.fallbackSurface).not.toHaveProperty('edgeId')
  })

  it('frames the south plane along its edge and up the slope', () => {
    const { frame } = planeOf('south')

    expectPoint(frame.origin, { x: 0, y: 0, height: CEILING_HEIGHT_MM })
    expectPoint(frame.uAxis, { x: 1, y: 0, height: 0 })
    expectPoint(frame.vAxis, { x: 0, y: SLOPE_RUN, height: SLOPE_RISE })
    expect(frame.vAxis.y).toBeCloseTo(0.894427, FRAME_DIGITS)
    expect(frame.vAxis.height).toBeCloseTo(0.447214, FRAME_DIGITS)
  })

  it('frames the east plane from the foot of the plan origin on its plate line', () => {
    const { frame } = planeOf('east')

    expectPoint(frame.origin, { x: 10000, y: 0, height: CEILING_HEIGHT_MM })
    expectPoint(frame.uAxis, { x: 0, y: 1, height: 0 })
    expectPoint(frame.vAxis, { x: -SLOPE_RUN, y: 0, height: SLOPE_RISE })
  })

  it('frames the north plane along the stored direction of its edge', () => {
    const { frame } = planeOf('north')

    expectPoint(frame.origin, { x: 0, y: 6000, height: CEILING_HEIGHT_MM })
    expectPoint(frame.uAxis, { x: -1, y: 0, height: 0 })
    expectPoint(frame.vAxis, { x: 0, y: -SLOPE_RUN, height: SLOPE_RISE })
  })

  it('holds the corners of the faces of each edge, snapped to the derived grid, as pieces', () => {
    const { faces } = deriveRoofGeometry(roof, floor)

    for (const plane of node.planes) {
      const expected = faces
        .filter((face) => face.edgeId === plane.edgeId)
        .map((face) =>
          face.corners.map(({ x, y, height }) => ({
            x: snapToDerivedGrid(x),
            y: snapToDerivedGrid(y),
            height: snapToDerivedGrid(height),
          })),
        )
      expect(plane.pieces).toEqual(expected)
    }
  })

  it('reaches the highest corner of the south plane at the top of the roof', () => {
    const heights = planeOf('south').pieces.flatMap((piece) => piece.map(({ height }) => height))

    expect(Math.max(...heights)).toBe(SOUTH_HIGHEST_CORNER_MM)
    expect(node.top).toBe(SOUTH_HIGHEST_CORNER_MM)
  })

  describe('for a roof stored clockwise', () => {
    const clockwise = sampleRoof(
      {},
      {
        outline: [
          { id: 'south', start: { x: 0, y: 0 }, kind: 'eave' },
          { id: 'west', start: { x: 0, y: 6000 }, kind: 'eave' },
          { id: 'north', start: { x: 10000, y: 6000 }, kind: 'eave' },
          { id: 'east', start: { x: 10000, y: 0 }, kind: 'eave' },
        ],
      },
    )
    const counterclockwise = sampleRoof(
      {},
      {
        outline: [
          { id: 'east', start: { x: 0, y: 0 }, kind: 'eave' },
          { id: 'north', start: { x: 10000, y: 0 }, kind: 'eave' },
          { id: 'west', start: { x: 10000, y: 6000 }, kind: 'eave' },
          { id: 'south', start: { x: 0, y: 6000 }, kind: 'eave' },
        ],
      },
    )
    const wound = roofSceneNode(clockwise, floor)
    const expected = roofSceneNode(counterclockwise, floor)

    it('frames each plane as for the same roof wound counterclockwise', () => {
      expect(wound.planes.map((plane) => plane.edgeId)).toEqual(
        expected.planes.map((plane) => plane.edgeId),
      )
      for (const plane of wound.planes) {
        const want = expected.planes.find((candidate) => candidate.edgeId === plane.edgeId)
        expectPoint(plane.frame.origin, want!.frame.origin)
        expectPoint(plane.frame.uAxis, want!.frame.uAxis)
        expectPoint(plane.frame.vAxis, want!.frame.vAxis)
      }
      expect(wound.top).toBe(expected.top)
    })

    it('runs the up-slope axis of each plane within the plane of its faces', () => {
      for (const plane of wound.planes) {
        const normal = unitNormalOf(plane.pieces[0]!)
        expect(dotOf(plane.frame.vAxis, normal)).toBeCloseTo(0, FRAME_DIGITS)
      }
    })
  })
})

describe('isRoofSceneNode', () => {
  it('tells a roof scene node apart from a scene node of another kind', () => {
    const wallNode: ElementSceneNode = {
      id: 'wall:w1',
      kind: 'wall',
      element: { kind: 'wall', id: 'w1' },
      floorId: 'f1',
    }

    expect(isRoofSceneNode(node)).toBe(true)
    expect(isRoofSceneNode(wallNode)).toBe(false)
  })
})

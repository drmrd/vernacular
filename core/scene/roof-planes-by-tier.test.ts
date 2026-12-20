import { describe, expect, it } from 'vitest'
import { createFloor } from '../model/factories'
import { surfaceKey } from '../model/paint'
import type { Roof } from '../model/roof'
import { deriveRoofGeometry } from '../roof/roof-geometry'
import { HIP_KINDS, sampleRoof } from '../roof/roof-samples-test-support'
import { gambrelRoof, mansardRoof, SIDES } from '../roof/two-plane-roof-samples-test-support'
import { roofPlanesOf } from './roof-planes'
import { roofSceneNode, type RoofPlaneNode } from './roof-scene-node'

const AREA_TOLERANCE_DIGITS = 0
const OUTLINE_MM2 = 80_000_000

const floor = createFloor('Ground', { id: 'f1', elevation: 0, defaultCeilingHeight: 2438 })

describe('the planes of a roof without a profile', () => {
  const roof = sampleRoof(HIP_KINDS)
  const geometry = deriveRoofGeometry(roof, floor)
  const edgeIds = [...new Set(geometry.faces.map((face) => face.edgeId))]

  it('are one plane per edge, referred to by the edge alone and with no tier', () => {
    for (const planes of [roofPlanesOf(roof, geometry), roofSceneNode(roof, floor).planes]) {
      expect(planes.map(({ edgeId }) => edgeId)).toStrictEqual(edgeIds)
      for (const plane of planes) {
        expect('tier' in plane).toBe(false)
        expect(plane.surface).toStrictEqual({
          kind: 'roof-plane',
          roofId: roof.id,
          edgeId: plane.edgeId,
        })
        expect(plane.fallbackSurface).toStrictEqual({ kind: 'roof-plane', roofId: roof.id })
      }
    }
  })
})

describe('the paint keys of the planes of one roof', () => {
  it.each([
    ['a plain roof', sampleRoof(HIP_KINDS)],
    ['a mansard', mansardRoof()],
    ['a gambrel', gambrelRoof()],
  ])('are all different for %s', (_name, roof: Roof) => {
    const planes = roofSceneNode(roof, floor).planes
    const keys = planes.map((plane) => surfaceKey(plane.surface))

    expect(new Set(keys).size).toBe(planes.length)
  })
})

function planAreaOf(pieces: RoofPlaneNode['pieces']): number {
  return pieces.reduce((sum, piece) => {
    const doubled = piece.reduce((acc, point, index) => {
      const next = piece[(index + 1) % piece.length]!
      return acc + point.x * next.y - next.x * point.y
    }, 0)
    return sum + Math.abs(doubled) / 2
  }, 0)
}

describe('the plan area of the planes of a mansard', () => {
  const roof = mansardRoof()
  const planes = roofSceneNode(roof, floor).planes
  it('covers the area inside the outline once, with no gap and no overlap', () => {
    const total = planes.reduce((sum, plane) => sum + planAreaOf(plane.pieces), 0)

    expect(total).toBeCloseTo(OUTLINE_MM2, AREA_TOLERANCE_DIGITS)
  })

  it('keeps for each edge the area its faces had before the planes split by tier', () => {
    const faces = deriveRoofGeometry(roof, floor).faces
    for (const side of SIDES) {
      const before = faces
        .filter((face) => face.edgeId === side)
        .reduce((sum, face) => sum + planAreaOf([face.corners]), 0)
      const after = planes
        .filter((plane) => plane.edgeId === side)
        .reduce((sum, plane) => sum + planAreaOf(plane.pieces), 0)

      expect(after).toBeCloseTo(before, AREA_TOLERANCE_DIGITS)
    }
  })
})

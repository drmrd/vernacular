import { describe, expect, it } from 'vitest'
import { createFloor } from '../model/factories'
import { surfaceKey } from '../model/paint'
import type { Roof } from '../model/roof'
import { deriveRoofGeometry } from '../roof/roof-geometry'
import { HIP_KINDS, sampleRoof } from '../roof/roof-samples-test-support'
import { gambrelRoof, mansardRoof } from '../roof/two-plane-roof-samples-test-support'
import { roofPlanesOf } from './roof-planes'
import { roofSceneNode } from './roof-scene-node'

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

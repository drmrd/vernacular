import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import { colorFromHex, patternTreatment, solidTreatment, surfaceKey } from '../../core'
import { PhysicalMaterialProvider } from './physical-material-provider'
import { roleMaterialParameters, slabTopDepthBiasParameters } from './role-appearance'

const FLOOR_REF = { kind: 'floor', floorId: 'f1' } as const
const FLOOR_KEY = surfaceKey(FLOOR_REF)
const PAINT = colorFromHex('#3366cc')
const MOTIF_SCALE_MM = 300

const FLOOR_FINISHES: [string, ConstructorParameters<typeof PhysicalMaterialProvider>[0]][] = [
  ['no paint', {}],
  ['a solid paint', { paint: { [FLOOR_KEY]: solidTreatment(PAINT, 'matte') } }],
  ['a pattern', { paint: { [FLOOR_KEY]: patternTreatment('tile-grid', MOTIF_SCALE_MM, [PAINT]) } }],
  [
    'an image',
    {
      images: {
        [FLOOR_KEY]: {
          appearance: { texture: new THREE.Texture(), tileSize: { width: 600, height: 300 } },
          rotationDeg: 0,
        },
      },
    },
  ],
]

describe('the material of the base of a floor slab', () => {
  it.each(FLOOR_FINISHES)(
    'keeps its own depth rung on a floor with %s, after the floor top has been drawn',
    (_finish, options) => {
      const provider = new PhysicalMaterialProvider(options)

      const top = provider.material('top', FLOOR_REF)
      const slabBase = provider.material('slabBase', FLOOR_REF)

      const rung = roleMaterialParameters('slabBase')
      expect(slabBase.name).toBe('slabBase')
      expect(slabBase.polygonOffset).toBe(true)
      expect(slabBase.polygonOffsetFactor).toBe(rung.polygonOffsetFactor)
      expect(slabBase.polygonOffsetUnits).toBe(rung.polygonOffsetUnits)
      expect(top.polygonOffsetFactor).toBe(slabTopDepthBiasParameters().polygonOffsetFactor)
    },
  )
})

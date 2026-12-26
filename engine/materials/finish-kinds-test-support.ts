import * as THREE from 'three'

import {
  colorFromHex,
  patternTreatment,
  solidTreatment,
  surfaceKey,
  tiledImageTreatment,
  type SurfaceRef,
} from '../../core'
import type { SurfaceMaterialOptions } from './surface-material-provider'

const PAINT_HEX = '#3366cc'
const WHITE_HEX = '#ffffff'
const MOTIF_SCALE_MM = 300
const TILE_SIZE = { width: 600, height: 300 }

export interface FinishKind {
  name: string
  /** The provider options that put this finish on the surface. */
  on: (ref: SurfaceRef) => SurfaceMaterialOptions
  /** The base color the finished material draws with. */
  color: THREE.Color
}

export const FINISH_KINDS: FinishKind[] = [
  {
    name: 'a solid paint',
    on: (ref) => ({
      paint: { [surfaceKey(ref)]: solidTreatment(colorFromHex(PAINT_HEX), 'matte') },
    }),
    color: new THREE.Color(PAINT_HEX),
  },
  {
    name: 'a registered pattern',
    on: (ref) => ({
      paint: {
        [surfaceKey(ref)]: patternTreatment('tile-grid', MOTIF_SCALE_MM, [colorFromHex(PAINT_HEX)]),
      },
    }),
    color: new THREE.Color(WHITE_HEX),
  },
  {
    name: 'a tiled image',
    on: (ref) => ({
      paint: {
        [surfaceKey(ref)]: tiledImageTreatment(
          { scope: 'project', contentHash: 'abc123' },
          { tint: colorFromHex(PAINT_HEX) },
        ),
      },
      images: {
        [surfaceKey(ref)]: {
          appearance: { texture: new THREE.Texture(), tileSize: TILE_SIZE },
          rotationDeg: 0,
        },
      },
    }),
    color: new THREE.Color(WHITE_HEX),
  },
]

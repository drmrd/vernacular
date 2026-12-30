import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import {
  builtinCladdingPatterns,
  drawnMotif,
  exteriorRegionRef,
  getEntry,
  rasterPattern,
  surfaceKey,
  treatmentForPattern,
  type PatternFinish,
  type SurfacePattern,
} from '../../core'
import { PhysicalMaterialProvider } from './physical-material-provider'

const WALL = exteriorRegionRef('w', 'left')

function entryOf(patternId: string): SurfacePattern {
  const entry = getEntry(builtinCladdingPatterns, patternId)
  if (entry === undefined) throw new Error(`missing cladding ${patternId}`)
  return entry
}

/** The bond as a first pick stores it, at its own course height unless one is given. */
function finishOf(patternId: string, courseHeight?: number): PatternFinish {
  const first = treatmentForPattern(entryOf(patternId))
  if (first.kind !== 'pattern') throw new Error(`${patternId} is not a pattern`)
  return { ...first, scale: courseHeight ?? first.scale }
}

const providerFor = (treatment: PatternFinish): PhysicalMaterialProvider =>
  new PhysicalMaterialProvider({ paint: { [surfaceKey(WALL)]: treatment } })

// BIA Technical Note 30 for the bonds, and BIA Technical Note 10, Table 1, for the modular brick.
describe('the tile of a brick bond on a wall', () => {
  it.each([
    { id: 'brick-flemish-bond', courseHeight: 67.7, width: 304.8, height: 135.4 },
    { id: 'brick-flemish-bond', courseHeight: 76.2, width: 304.8, height: 152.4 },
    { id: 'brick-common-bond', courseHeight: 67.7, width: 203.2, height: 473.9 },
    { id: 'brick-common-bond', courseHeight: 76.2, width: 203.2, height: 533.4 },
  ])(
    'is $width by $height mm for $id in courses of $courseHeight mm',
    ({ id, courseHeight, width, height }) => {
      const placement = providerFor(finishOf(id, courseHeight)).placement('exteriorFace', WALL)

      expect(placement?.tileSize.width).toBeCloseTo(width, 3)
      expect(placement?.tileSize.height).toBeCloseTo(height, 3)
    },
  )
})

describe('the 3D material of a brick bond on a wall', () => {
  it.each(['brick-flemish-bond', 'brick-common-bond'])(
    'holds the raster of %s, repeated both ways and not flipped',
    (id) => {
      const treatment = finishOf(id)
      const raster = rasterPattern(drawnMotif(entryOf(id), treatment), treatment.colors)

      const material = providerFor(treatment).material('exteriorFace', WALL)

      const map = (material as THREE.MeshStandardMaterial).map as THREE.DataTexture
      expect(map).toBeInstanceOf(THREE.DataTexture)
      expect(map.image).toMatchObject({ width: raster.width, height: raster.height })
      expect(map.image.data).toEqual(raster.pixels)
      expect(map.wrapS).toBe(THREE.RepeatWrapping)
      expect(map.wrapT).toBe(THREE.RepeatWrapping)
      expect(map.flipY).toBe(false)
    },
  )
})

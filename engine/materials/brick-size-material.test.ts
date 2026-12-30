import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import {
  DEFAULT_BRICK_SIZE,
  builtinBrickSizes,
  builtinSurfacePatterns,
  colorFromHex,
  drawnMotif,
  exteriorRegionRef,
  getEntry,
  inBrickSize,
  patternTreatment,
  rasterPattern,
  surfaceKey,
  type NamedBrickSize,
  type PatternFinish,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../../core'
import { PhysicalMaterialProvider } from './physical-material-provider'

const WALL = exteriorRegionRef('w1', 'left')
const OTHER_WALL = exteriorRegionRef('w2', 'left')
const COLORS = [colorFromHex('#9c4a35'), colorFromHex('#ffffff')]

function sizeNamed(id: string): NamedBrickSize {
  const size = getEntry(builtinBrickSizes, id)
  if (size === undefined) throw new Error(`missing brick size ${id}`)
  return size
}

function flemishWithoutBrick(courseHeight: number): PatternFinish {
  return {
    kind: 'pattern',
    patternId: 'brick-flemish-bond',
    scale: courseHeight,
    colors: COLORS,
  }
}

function flemishIn(sizeId: string): PatternFinish {
  return inBrickSize(flemishWithoutBrick(DEFAULT_BRICK_SIZE.courseHeight), sizeNamed(sizeId))
}

function pixelsDrawnFor(treatment: PatternFinish): Uint8ClampedArray {
  const pattern = getEntry(builtinSurfacePatterns, treatment.patternId)
  if (pattern === undefined) throw new Error(`missing pattern ${treatment.patternId}`)
  return rasterPattern(drawnMotif(pattern, treatment), treatment.colors).pixels
}

function providerFor(
  ...walls: readonly (readonly [SurfaceRef, SurfaceTreatment])[]
): PhysicalMaterialProvider {
  const paint = Object.fromEntries(walls.map(([ref, finish]) => [surfaceKey(ref), finish]))
  return new PhysicalMaterialProvider({ paint })
}

function mapOf(provider: PhysicalMaterialProvider, ref: SurfaceRef): THREE.DataTexture {
  const { map } = provider.material('exteriorFace', ref) as THREE.MeshStandardMaterial
  expect(map).toBeInstanceOf(THREE.DataTexture)
  return map as THREE.DataTexture
}

function tileOf(provider: PhysicalMaterialProvider, ref: SurfaceRef) {
  const placement = provider.placement('exteriorFace', ref)
  if (placement === undefined) throw new Error('the surface has no placement')
  return placement.tileSize
}

/** The height of all the bed joints of one tile: the rows that are white mortar from end to end. */
function bedJointHeightMm(provider: PhysicalMaterialProvider, ref: SurfaceRef): number {
  const { data, width, height } = mapOf(provider, ref).image
  const bytes = data as Uint8ClampedArray
  const rows = Array.from({ length: height }, (_, row) =>
    bytes.subarray(row * width * 4, (row + 1) * width * 4),
  )
  const mortarRows = rows.filter((row) => row.every((byte) => byte === 255))
  return (mortarRows.length * tileOf(provider, ref).height) / height
}

describe('the 3D material of a brick bond at its stored size', () => {
  // Hool and Johnson (1920), page 915, for the size; Kidder (1898), section 235, for the joint.
  // BIA Technical Note 30 for the Flemish bond.
  it('lays the tile and draws the map of the stored brick', () => {
    const roman = flemishIn('roman-1889')

    const provider = providerFor([WALL, roman])

    expect(tileOf(provider, WALL).width).toBeCloseTo(414.9, 1)
    expect(tileOf(provider, WALL).height).toBeCloseTo(89, 1)
    expect(mapOf(provider, WALL).image.data).toEqual(pixelsDrawnFor(roman))
  })

  // BIA Technical Note 10 (2009), Table 1, for the modular brick; the 1889 brick as above.
  it('draws a map for each size of one bond in the same colors', () => {
    const modular = flemishIn('modular')
    const roman = flemishIn('roman-1889')

    const provider = providerFor([WALL, modular], [OTHER_WALL, roman])

    expect(mapOf(provider, OTHER_WALL)).not.toBe(mapOf(provider, WALL))
    expect(mapOf(provider, WALL).image.data).toEqual(pixelsDrawnFor(modular))
    expect(mapOf(provider, OTHER_WALL).image.data).toEqual(pixelsDrawnFor(roman))
  })

  // BIA Technical Note 10 (2009): the modular brick is 193.7 mm long with a 9.5 mm joint.
  it('keeps the length and the joint of the brick when only the course height changes', () => {
    const tallCourses: PatternFinish = { ...flemishIn('modular'), scale: 76.2 }

    const provider = providerFor([WALL, tallCourses])

    expect(tileOf(provider, WALL).width).toBeCloseTo(304.8, 1)
    expect(tileOf(provider, WALL).height).toBeCloseTo(152.4, 1)
    // Two bed joints of 9.5 mm, each to within one pixel of the raster.
    expect(Math.abs(bedJointHeightMm(provider, WALL) - 19)).toBeLessThan(1.2)
  })
})

describe('the sharing of pattern maps between surfaces', () => {
  it('shares one map between walls in the same bond, colors, and size', () => {
    const provider = providerFor(
      [WALL, flemishIn('roman-1889')],
      [OTHER_WALL, flemishIn('roman-1889')],
    )

    expect(mapOf(provider, OTHER_WALL)).toBe(mapOf(provider, WALL))
  })

  it('shares one map between slate roofs of different scales', () => {
    const roof = { kind: 'roof-plane', roofId: 'r1' } as const
    const otherRoof = { kind: 'roof-plane', roofId: 'r2' } as const

    const provider = providerFor(
      [roof, patternTreatment('slate', 200, COLORS)],
      [otherRoof, patternTreatment('slate', 400, COLORS)],
    )

    expect(mapOf(provider, otherRoof)).toBe(mapOf(provider, roof))
  })
})

describe('the 3D material of a brick bond with no stored brick', () => {
  // BIA Technical Note 10 (2009), Table 1, for the modular brick.
  it('draws the modular brick', () => {
    const unsized = flemishWithoutBrick(DEFAULT_BRICK_SIZE.courseHeight)

    const provider = providerFor([WALL, unsized])

    expect(tileOf(provider, WALL).width).toBeCloseTo(304.8, 1)
    expect(tileOf(provider, WALL).height).toBeCloseTo(135.4, 1)
    expect(mapOf(provider, WALL).image.data).toEqual(pixelsDrawnFor(flemishIn('modular')))
  })

  // BIA Technical Note 10 (2009), Table 1, for the modular brick.
  it('keeps the length and the joint of the modular brick at another course height', () => {
    const tallCourses = flemishWithoutBrick(76.2)

    const provider = providerFor([WALL, tallCourses])

    expect(tileOf(provider, WALL).width).toBeCloseTo(304.8, 1)
    expect(tileOf(provider, WALL).height).toBeCloseTo(152.4, 1)
    // Two bed joints of 9.5 mm, each to within one pixel of the raster.
    expect(Math.abs(bedJointHeightMm(provider, WALL) - 19)).toBeLessThan(1.2)
  })
})

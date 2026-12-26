import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import {
  WALL_NODE_PREFIX,
  builtinSurfacePatterns,
  colorFromHex,
  createEmptyProject,
  createFloor,
  createSceneGraphDeriver,
  createWall,
  getEntry,
  patternTreatment,
  rasterPattern,
  sceneGraphForFloor,
  solidTreatment,
  surfaceKey,
  type Color,
  type SurfacePattern,
} from '../../core'
import { findByEntityId, sceneOnce } from '../testing'
import { PhysicalMaterialProvider } from './physical-material-provider'

const FLOOR_REF = { kind: 'floor', floorId: 'f1' } as const
const ROOF_REF = { kind: 'roof-plane', roofId: 'r1' } as const
const PLANK_WIDTH = 150
const STORED_HEX = '#c8a070'
const OTHER_HEX = '#336699'

/** A color with the OKLab value of `hex` under a text that cannot be read. */
const unreadable = (hex: string): Color => ({ ...colorFromHex(hex), srgbHex: 'tan' })

const plankIn = (color: Color) => patternTreatment('plank', PLANK_WIDTH, [color])

function plank(): SurfacePattern {
  const pattern = getEntry(builtinSurfacePatterns, 'plank')
  if (pattern === undefined) throw new Error('missing builtin pattern plank')
  return pattern
}

function imageDataOf(material: THREE.Material): unknown {
  const { map } = material as THREE.MeshStandardMaterial
  expect(map).toBeInstanceOf(THREE.DataTexture)
  return (map as THREE.DataTexture).image.data
}

/** A square room, 4 m on a side. */
function roomWalls() {
  const corners = [
    { x: 0, y: 0 },
    { x: 4000, y: 0 },
    { x: 4000, y: 4000 },
    { x: 0, y: 4000 },
  ]
  return corners.map((start, index) =>
    createWall(start, corners[(index + 1) % corners.length]!, { id: `w${index}` }),
  )
}

describe('a surface with a pattern color that cannot be read', () => {
  it('draws the pattern from the stored value and leaves other surfaces their color', () => {
    const provider = new PhysicalMaterialProvider({
      paint: {
        [surfaceKey(FLOOR_REF)]: plankIn(unreadable(STORED_HEX)),
        [surfaceKey(ROOF_REF)]: solidTreatment(colorFromHex(OTHER_HEX), 'matte'),
      },
    })

    const floor = provider.material('top', FLOOR_REF)
    const roof = provider.material('top', ROOF_REF) as THREE.MeshStandardMaterial

    const expected = rasterPattern(plank().motif, [colorFromHex(STORED_HEX)])
    expect(imageDataOf(floor)).toEqual(expected.pixels)
    expect(`#${roof.color.getHexString()}`).toBe(OTHER_HEX)
  })

  it('keeps one texture for each stored value behind the same unreadable text', () => {
    const provider = new PhysicalMaterialProvider({
      paint: {
        [surfaceKey(FLOOR_REF)]: plankIn(unreadable(STORED_HEX)),
        [surfaceKey(ROOF_REF)]: plankIn(unreadable(OTHER_HEX)),
      },
    })

    const floor = provider.material('top', FLOOR_REF)
    const roof = provider.material('top', ROOF_REF)

    expect(imageDataOf(roof)).not.toEqual(imageDataOf(floor))
  })

  it('still builds the walls of the story in the scene', () => {
    const base = createEmptyProject({
      name: 'Unreadable color',
      units: 'metric',
      period: 'period',
      appVersion: '0',
    })
    const story = createFloor('Ground', { id: 'g', walls: roomWalls() })
    const graph = createSceneGraphDeriver()({ ...base, floors: [story] })
    const paint = {
      [surfaceKey({ kind: 'floor', floorId: 'g' })]: plankIn(unreadable(STORED_HEX)),
    }

    const { root } = sceneOnce(sceneGraphForFloor(graph, 'g'), { paint })

    expect(findByEntityId(root, `${WALL_NODE_PREFIX}w0`)).not.toBeNull()
  })
})

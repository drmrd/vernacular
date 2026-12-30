import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import {
  builtinSurfacePatterns,
  colorFromHex,
  getEntry,
  patternTreatment,
  roomSurfaceKey,
  roomSurfaceRef,
  solidTreatment,
  surfaceKey,
  tiledImageTreatment,
  type RoomSurfaceKind,
  type SurfaceTreatment,
} from '../../core'
import { PhysicalMaterialProvider } from './physical-material-provider'
import type { SurfaceImage } from './surface-image'

const RED = '#aa2211'
const BLUE = '#1133cc'
const GREEN = '#227744'
const STORY_ROTATION_DEG = 0
const OWN_ROTATION_DEG = 90
const TILE_SIZE = { width: 600, height: 300 }

const SURFACES = [
  { surface: 'floor', role: 'top', storyKind: 'floor', roomKind: 'room-floor' },
  { surface: 'ceiling', role: 'base', storyKind: 'ceiling', roomKind: 'room-ceiling' },
] as const

const STORY_FLOOR = { kind: 'floor', floorId: 'f1' } as const
const STORY_CEILING = { kind: 'ceiling', floorId: 'f1' } as const

function rooms(kind: RoomSurfaceKind) {
  const room = (id: string) => ({ id, floorId: 'f1' })
  return {
    a: roomSurfaceRef(kind, { ...room('room:record:r1'), recordId: 'r1' }),
    b: roomSurfaceRef(kind, room('room:faces:b')),
    c: roomSurfaceRef(kind, room('room:faces:c')),
  }
}

const FLOOR_ROOMS = rooms('room-floor')
const CEILING_ROOMS = rooms('room-ceiling')
const STORY_KEY = surfaceKey(STORY_FLOOR)
const OWN_KEY = roomSurfaceKey('room-floor', 'r1')

function solid(hex: string): SurfaceTreatment {
  return solidTreatment(colorFromHex(hex), 'matte')
}

function imageFor(texture: THREE.Texture, rotationDeg: number): SurfaceImage {
  return { appearance: { texture, tileSize: TILE_SIZE }, rotationDeg }
}

function standard(material: THREE.Material): THREE.MeshStandardMaterial {
  return material as THREE.MeshStandardMaterial
}

function hexOf(material: THREE.Material): string {
  return `#${standard(material).color.getHexString()}`
}

describe.each(SURFACES)('the $surface material of a room', ({ role, storyKind, roomKind }) => {
  const story = { kind: storyKind, floorId: 'f1' }
  const { a, b, c } = rooms(roomKind)
  const paint = {
    [surfaceKey(story)]: solid(RED),
    [roomSurfaceKey(roomKind, 'r1')]: solid(BLUE),
  }

  it('shows its own finish, and the finish of the story when it has none', () => {
    const provider = new PhysicalMaterialProvider({ paint })

    expect(hexOf(provider.material(role, a))).toBe(BLUE)
    expect(hexOf(provider.material(role, b))).toBe(RED)
  })

  it('is one instance for the story and every room that shows its finish', () => {
    const provider = new PhysicalMaterialProvider({ paint })

    const own = provider.material(role, a)
    const first = provider.material(role, b)
    const second = provider.material(role, c)

    expect(second).toBe(first)
    expect(provider.material(role, story)).toBe(first)
    expect(own).not.toBe(first)
    expect(provider.heldMaterials()).toHaveLength(2)
  })
})

describe('a room with no finish of its own on a surface', () => {
  it('shows the ceiling of the story when only its floor has its own finish', () => {
    const paint = {
      [surfaceKey(STORY_CEILING)]: solid(GREEN),
      [OWN_KEY]: solid(BLUE),
    }
    const provider = new PhysicalMaterialProvider({ paint })

    const ceiling = provider.material('base', CEILING_ROOMS.a)

    expect(hexOf(ceiling)).toBe(GREEN)
    expect(ceiling).toBe(provider.material('base', STORY_CEILING))
  })

  it('shares the neutral material of the story when there is no paint', () => {
    const provider = new PhysicalMaterialProvider({})

    const neutral = provider.material('top', STORY_FLOOR)

    expect(provider.material('top', FLOOR_ROOMS.a)).toBe(neutral)
    expect(provider.material('top', FLOOR_ROOMS.b)).toBe(neutral)
  })

  it('keeps the underside of the slab neutral when the room has a finish', () => {
    const provider = new PhysicalMaterialProvider({ paint: { [OWN_KEY]: solid(BLUE) } })

    const underside = provider.material('slabBase', FLOOR_ROOMS.a)

    expect(underside).toBe(provider.material('slabBase', STORY_FLOOR))
    expect(underside).toBe(provider.material('slabBase'))
    expect(hexOf(underside)).not.toBe(BLUE)
  })
})

describe('a room with a pattern of its own', () => {
  it('draws the pattern at the placement it has on a story', () => {
    const plank = getEntry(builtinSurfacePatterns, 'plank')
    if (plank === undefined) throw new Error('missing builtin pattern plank')
    const treatment = patternTreatment('plank', 150, plank.colors)
    const room = new PhysicalMaterialProvider({ paint: { [OWN_KEY]: treatment } })
    const story = new PhysicalMaterialProvider({ paint: { [STORY_KEY]: treatment } })

    const placement = room.placement('top', FLOOR_ROOMS.a)

    expect(standard(room.material('top', FLOOR_ROOMS.a)).map).not.toBeNull()
    expect(placement).toBeDefined()
    expect(placement).toEqual(story.placement('top', STORY_FLOOR))
    expect(room.placement('top', FLOOR_ROOMS.b)).toBeUndefined()
  })
})

describe('a room on a story that has an image', () => {
  const storyTexture = new THREE.Texture()
  const storyImages = { [STORY_KEY]: imageFor(storyTexture, STORY_ROTATION_DEG) }
  const ownTiledImage = tiledImageTreatment(
    { scope: 'project', contentHash: 'own-image' },
    { tint: colorFromHex(GREEN) },
  )

  it('draws the image and takes its placement when it has no finish of its own', () => {
    const provider = new PhysicalMaterialProvider({ images: storyImages })

    expect(standard(provider.material('top', FLOOR_ROOMS.b)).map).toBe(storyTexture)
    expect(provider.placement('top', FLOOR_ROOMS.b)).toEqual({
      tileSize: TILE_SIZE,
      rotationDeg: STORY_ROTATION_DEG,
      floorElevation: 0,
    })
  })

  it('draws its own solid color, not the image of the story', () => {
    const provider = new PhysicalMaterialProvider({
      paint: { [OWN_KEY]: solid(BLUE) },
      images: storyImages,
    })

    const material = provider.material('top', FLOOR_ROOMS.a)

    expect(hexOf(material)).toBe(BLUE)
    expect(standard(material).map).toBeNull()
    expect(provider.placement('top', FLOOR_ROOMS.a)).toBeUndefined()
  })

  it('draws its own image at its own rotation', () => {
    const ownTexture = new THREE.Texture()
    const provider = new PhysicalMaterialProvider({
      paint: { [OWN_KEY]: ownTiledImage },
      images: { ...storyImages, [OWN_KEY]: imageFor(ownTexture, OWN_ROTATION_DEG) },
    })

    expect(standard(provider.material('top', FLOOR_ROOMS.a)).map).toBe(ownTexture)
    expect(provider.placement('top', FLOOR_ROOMS.a)?.rotationDeg).toBe(OWN_ROTATION_DEG)
  })

  it('shows its own tint while its own image is not ready', () => {
    const provider = new PhysicalMaterialProvider({
      paint: { [OWN_KEY]: ownTiledImage },
      images: storyImages,
    })

    const material = provider.material('top', FLOOR_ROOMS.a)

    expect(hexOf(material)).toBe(GREEN)
    expect(standard(material).map).toBeNull()
    expect(provider.placement('top', FLOOR_ROOMS.a)).toBeUndefined()
  })
})

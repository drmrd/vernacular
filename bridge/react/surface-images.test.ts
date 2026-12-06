import { describe, expect, it } from 'vitest'
import {
  colorFromHex,
  solidTreatment,
  surfaceKey,
  tiledImageTreatment,
  type AssetReference,
} from '../../core'
import type { SurfaceImages } from '../../engine'
import { Texture } from '../../engine/testing'
import type { TextureState } from './texture-cache'
import {
  paintAssignments,
  readySurfaceImages,
  sameSurfaceImages,
  surfaceTextureStatus,
  type SurfaceImageAssignments,
} from './surface-images'

const brick: AssetReference = { scope: 'pack:brick@1.0.0', contentHash: 'sha256-brick' }
const plaster: AssetReference = { scope: 'pack:plaster@1.0.0', contentHash: 'sha256-plaster' }
const tileSize = { width: 200, height: 100 }

const readyBrick: TextureState = {
  status: 'ready',
  appearance: { texture: new Texture(), tileSize },
}
const readyPlaster: TextureState = {
  status: 'ready',
  appearance: { texture: new Texture(), tileSize },
}
const loading: TextureState = { status: 'loading' }
const failed: TextureState = { status: 'failed' }

function statesOf(brickState: TextureState, plasterState: TextureState) {
  return (reference: AssetReference): TextureState =>
    reference.contentHash === brick.contentHash ? brickState : plasterState
}

const bothSurfaces: SurfaceImageAssignments = {
  wallNorth: { texture: brick, rotationDeg: 90 },
  floorGround: { texture: plaster, rotationDeg: 0 },
}

describe('readySurfaceImages', () => {
  it('gives each surface with a ready texture its appearance and rotation', () => {
    const stateOf = statesOf(readyBrick, readyPlaster)

    const images = readySurfaceImages(bothSurfaces, stateOf)

    expect(images).toEqual({
      wallNorth: { appearance: readyBrick.appearance, rotationDeg: 90 },
      floorGround: { appearance: readyPlaster.appearance, rotationDeg: 0 },
    })
  })

  it('leaves out a surface whose texture is still loading or has failed', () => {
    const stateOf = statesOf(loading, failed)

    expect(readySurfaceImages(bothSurfaces, stateOf)).toEqual({})
  })

  it('keeps the ready surfaces when another surface is not ready', () => {
    const stateOf = statesOf(readyBrick, loading)

    expect(Object.keys(readySurfaceImages(bothSurfaces, stateOf))).toEqual(['wallNorth'])
  })

  it('gives nothing for no assignments', () => {
    expect(readySurfaceImages({}, statesOf(loading, loading))).toEqual({})
  })
})

describe('surfaceTextureStatus', () => {
  it('is none with no assignment', () => {
    expect(surfaceTextureStatus({}, statesOf(loading, loading))).toBe('none')
  })

  it('is loading while any texture loads, even when another has failed', () => {
    const stateOf = statesOf(failed, loading)

    expect(surfaceTextureStatus(bothSurfaces, stateOf)).toBe('loading')
  })

  it('is failed when none loads and any has failed', () => {
    const stateOf = statesOf(readyBrick, failed)

    expect(surfaceTextureStatus(bothSurfaces, stateOf)).toBe('failed')
  })

  it('is ready when every texture is ready', () => {
    const stateOf = statesOf(readyBrick, readyPlaster)

    expect(surfaceTextureStatus(bothSurfaces, stateOf)).toBe('ready')
  })
})

describe('sameSurfaceImages', () => {
  const brickImages: SurfaceImages = {
    wall: { appearance: { texture: new Texture(), tileSize }, rotationDeg: 0 },
  }
  const copyOf = (images: SurfaceImages): SurfaceImages => ({ wall: { ...images['wall']! } })

  it('is true for equal entries held in different objects', () => {
    expect(sameSurfaceImages(brickImages, copyOf(brickImages))).toBe(true)
  })

  it('is false when a surface has a different rotation', () => {
    const turned = { wall: { ...brickImages['wall']!, rotationDeg: 90 } }

    expect(sameSurfaceImages(brickImages, turned)).toBe(false)
  })

  it('is false when a surface has a different appearance', () => {
    const other = {
      wall: { ...brickImages['wall']!, appearance: { texture: new Texture(), tileSize } },
    }

    expect(sameSurfaceImages(brickImages, other)).toBe(false)
  })

  it('is false when the surfaces differ', () => {
    const renamed = { floor: brickImages['wall']! }

    expect(sameSurfaceImages(brickImages, renamed)).toBe(false)
    expect(sameSurfaceImages(brickImages, {})).toBe(false)
  })
})

describe('paintAssignments', () => {
  const tint = colorFromHex('#aa6644')
  const wall = surfaceKey({ kind: 'wall-face', wallId: 'w1', side: 'left' })
  const floor = surfaceKey({ kind: 'floor', floorId: 'g' })
  const ceiling = surfaceKey({ kind: 'ceiling', floorId: 'g' })

  it('assigns each tiled-image finish its texture and rotation, and nothing for other finishes', () => {
    const paint = {
      [wall]: tiledImageTreatment(brick, { tint, rotation: 90 }),
      [floor]: tiledImageTreatment(plaster, { tint }),
      [ceiling]: solidTreatment(tint, 'matte'),
    }

    expect(paintAssignments(paint)).toEqual({
      [wall]: { texture: brick, rotationDeg: 90 },
      [floor]: { texture: plaster, rotationDeg: 0 },
    })
  })
})

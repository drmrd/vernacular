import { describe, expect, it } from 'vitest'
import {
  colorFromHex,
  createEmptyProject,
  createFloor,
  createFurnitureInstance,
  createUnderlay,
  exteriorRegionRef,
  solidTreatment,
  surfaceKey,
  tiledImageTreatment,
  type AssetReference,
  type Project,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../../core'
import { collectReferencedAssets } from './referenced-assets'

const BRICK: AssetReference = { scope: 'pack:surfaces@1.0.0', contentHash: 'a'.repeat(64) }
const TINT = colorFromHex('#aa6644')
const FURNITURE_HASH = 'f'.repeat(64)
const UNDERLAY_HASH = 'e'.repeat(64)

function projectWithFurnitureAndUnderlay(): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  const furniture = createFurnitureInstance({
    assetRef: { scope: 'user', contentHash: FURNITURE_HASH },
    position: { x: 100, y: 200 },
    footprint: { width: 600, depth: 600 },
  })
  const underlay = createUnderlay({
    image: { scope: 'project', contentHash: UNDERLAY_HASH },
    width: 1000,
    height: 800,
  })
  const floor = createFloor('Ground', { id: 'g' })
  floor.furniture = [furniture]
  floor.underlays = [underlay]
  project.floors = [floor]
  return project
}

function projectPainted(paint: Array<[SurfaceRef, SurfaceTreatment]>): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  project.paint = Object.fromEntries(paint.map(([ref, treatment]) => [surfaceKey(ref), treatment]))
  return project
}

describe('collectReferencedAssets', () => {
  it('includes both the furniture asset and the raster underlay asset for a project that has both', () => {
    const project = projectWithFurnitureAndUnderlay()
    const refs = collectReferencedAssets(project)
    const hashes = refs.map((r) => r.contentHash)
    expect(hashes).toContain(FURNITURE_HASH)
    expect(hashes).toContain(UNDERLAY_HASH)
  })

  it('returns an empty array for an empty project with no floors', () => {
    const project = createEmptyProject({
      name: 'Empty',
      units: 'metric',
      period: 'victorian',
      appVersion: '0.0.0',
    })
    expect(collectReferencedAssets(project)).toEqual([])
  })
})

describe('collectReferencedAssets for finishes', () => {
  it('the texture of a tiled-image finish is a referenced asset', () => {
    const project = projectPainted([
      [{ kind: 'floor', floorId: 'g' }, tiledImageTreatment(BRICK, { tint: TINT })],
    ])

    expect(collectReferencedAssets(project)).toEqual([BRICK])
  })

  it('the texture of a tiled-image finish of one room is a referenced asset', () => {
    const room = { kind: 'room-floor' as const, floorId: 'g', roomId: 'r', roomRecordId: 'parlor' }
    const project = projectPainted([[room, tiledImageTreatment(BRICK, { tint: TINT })]])

    expect(Object.keys(project.paint ?? {})).toEqual(['room-floor:parlor'])
    expect(collectReferencedAssets(project)).toEqual([BRICK])
  })

  it('the textures of the cladding of a wall and of a story are referenced assets', () => {
    const stone: AssetReference = { scope: BRICK.scope, contentHash: 'b'.repeat(64) }
    const project = projectPainted([
      [exteriorRegionRef('w1', 'left'), tiledImageTreatment(BRICK, { tint: TINT })],
      [{ kind: 'story-exterior', floorId: 'g' }, tiledImageTreatment(stone, { tint: TINT })],
    ])

    expect(Object.keys(project.paint ?? {})).toEqual([
      'wall-face:w1:left:exterior',
      'story-exterior:g',
    ])
    const references = collectReferencedAssets(project)
    expect(references).toHaveLength(2)
    expect(references).toEqual(expect.arrayContaining([BRICK, stone]))
  })

  it('the textures of the walls of a room and of a story are referenced assets', () => {
    const paper: AssetReference = { scope: BRICK.scope, contentHash: 'c'.repeat(64) }
    const walls = { kind: 'room-walls' as const, floorId: 'g', roomId: 'r', roomRecordId: 'parlor' }
    const project = projectPainted([
      [walls, tiledImageTreatment(BRICK, { tint: TINT })],
      [{ kind: 'story-walls', floorId: 'g' }, tiledImageTreatment(paper, { tint: TINT })],
    ])

    expect(Object.keys(project.paint ?? {})).toEqual(['room-walls:parlor', 'story-walls:g'])
    const references = collectReferencedAssets(project)
    expect(references).toHaveLength(2)
    expect(references).toEqual(expect.arrayContaining([BRICK, paper]))
  })

  it('a project with only solid finishes references no texture', () => {
    const project = projectPainted([[{ kind: 'floor', floorId: 'g' }, solidTreatment(TINT, 'oak')]])

    expect(collectReferencedAssets(project)).toEqual([])
  })
})

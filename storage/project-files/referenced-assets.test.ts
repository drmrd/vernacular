import { describe, expect, it } from 'vitest'
import {
  colorFromHex,
  createEmptyProject,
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

describe('collectReferencedAssets for finishes', () => {
  it('the texture of a tiled-image finish is a referenced asset', () => {
    const project = projectPainted([
      [{ kind: 'floor', floorId: 'g' }, tiledImageTreatment(BRICK, { tint: TINT })],
    ])

    expect(collectReferencedAssets(project)).toEqual([BRICK])
  })

  it('two surfaces with one texture give one content hash in the project facts', () => {
    const project = projectPainted([
      [{ kind: 'floor', floorId: 'g' }, tiledImageTreatment(BRICK, { tint: TINT })],
      [
        { kind: 'wall-face', wallId: 'w1', side: 'left' },
        tiledImageTreatment(BRICK, { tint: TINT, rotation: 90 }),
      ],
    ])

    const hashes = collectReferencedAssets(project).map((reference) => reference.contentHash)

    expect([...new Set(hashes)]).toEqual([BRICK.contentHash])
  })

  it('a project with only solid finishes references no texture', () => {
    const project = projectPainted([[{ kind: 'floor', floorId: 'g' }, solidTreatment(TINT, 'oak')]])

    expect(collectReferencedAssets(project)).toEqual([])
  })
})

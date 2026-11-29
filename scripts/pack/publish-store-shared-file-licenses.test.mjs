// @vitest-environment node
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  expectRefusal,
  loadFixture,
  memoryStore,
  publicationError,
  publish,
  swatchFixture,
} from './publish-store-test-support.mjs'

function sharedThumbnail(fixture, lampLicense) {
  const [sofa, lamp] = fixture.manifest.assets
  const files = new Map(fixture.files)
  files.set(
    join('thumbnails', `${lamp.contentHash}.webp`),
    fixture.files.get(join('thumbnails', `${sofa.contentHash}.webp`)),
  )
  const assets = [sofa, { ...lamp, license: lampLicense, thumbnail: sofa.thumbnail }]
  return { files, manifest: { ...fixture.manifest, assets } }
}

function repeatedModel(fixture, secondLicense, firstLicense = 'CC0-1.0') {
  const [sofa] = fixture.manifest.assets
  const assets = [
    { ...sofa, license: firstLicense },
    { ...sofa, name: 'Second sofa', license: secondLicense },
  ]
  return { files: fixture.files, manifest: { ...fixture.manifest, assets } }
}

function modelThumbnailAsTexture(fixture, textureLicense) {
  const [sofa] = fixture.manifest.assets
  const { files, asset } = swatchFixture(fixture, sofa)
  const assets = [sofa, { ...asset, license: textureLicense }]
  return { files, manifest: { ...fixture.manifest, assets } }
}

async function expectFirstPublishRefused(pack, label, reason) {
  const store = memoryStore()
  await expectRefusal(store, () => publish(store, pack), { label, reason })
}

async function expectPublished(pack, label, store = memoryStore()) {
  const error = await publicationError(() => publish(store, pack))
  expect.soft(error, label).toBeUndefined()
}

describe('publishPack with a file used more than once', () => {
  it('refuses a manifest that gives one file two licenses', async () => {
    const fixture = await loadFixture()

    await expectFirstPublishRefused(
      sharedThumbnail(fixture, 'CC-BY-SA-4.0'),
      'two assets share a thumbnail under different licenses',
      /^(?=[\s\S]*Example (sofa|lamp))(?=[\s\S]*CC0-1\.0)(?=[\s\S]*CC-BY-SA-4\.0)/,
    )
    await expectFirstPublishRefused(
      repeatedModel(fixture, 'CC-BY-4.0'),
      'one model file is listed twice under different licenses',
      /^(?=[\s\S]*(Example|Second) sofa)(?=[\s\S]*CC0-1\.0)(?=[\s\S]*CC-BY-4\.0)/,
    )

    await expectPublished(sharedThumbnail(fixture, 'CC0-1.0'), 'a shared thumbnail, one license')
    await expectPublished(repeatedModel(fixture, 'CC0-1.0'), 'a repeated model, one license')
  })

  it('refuses a split license in either order and across file kinds', async () => {
    const fixture = await loadFixture()

    await expectFirstPublishRefused(
      repeatedModel(fixture, 'CC0-1.0', 'CC-BY-4.0'),
      'the more permissive license is listed second',
      /^(?=[\s\S]*(Example|Second) sofa)(?=[\s\S]*CC-BY-4\.0)(?=[\s\S]*CC0-1\.0)/,
    )
    await expectFirstPublishRefused(
      modelThumbnailAsTexture(fixture, 'CC-BY-4.0'),
      'a texture reuses a model thumbnail under a different license',
      /^(?=[\s\S]*(Example sofa|Parlor swatch))(?=[\s\S]*CC0-1\.0)(?=[\s\S]*CC-BY-4\.0)/,
    )

    await expectPublished(
      modelThumbnailAsTexture(fixture, 'CC0-1.0'),
      'a texture reuses a model thumbnail, one license',
    )
  })

  it('publishes the next version of a pack that shares a file under one license', async () => {
    const pack = sharedThumbnail(await loadFixture(), 'CC0-1.0')
    const nextVersion = { ...pack, manifest: { ...pack.manifest, version: '1.1.0' } }
    const store = memoryStore()

    await expectPublished(pack, 'the first release', store)
    await expectPublished(nextVersion, 'the next version', store)
  })
})

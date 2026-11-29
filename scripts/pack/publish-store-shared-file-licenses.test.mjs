// @vitest-environment node
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  expectRefusal,
  loadFixture,
  memoryStore,
  publicationError,
  publish,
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

function repeatedModel(fixture, secondLicense) {
  const [sofa] = fixture.manifest.assets
  const assets = [sofa, { ...sofa, name: 'Second sofa', license: secondLicense }]
  return { files: fixture.files, manifest: { ...fixture.manifest, assets } }
}

async function expectFirstPublishRefused(pack, label, reason) {
  const store = memoryStore()
  await expectRefusal(store, () => publish(store, pack), { label, reason })
}

async function expectPublished(pack, label) {
  const store = memoryStore()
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
})

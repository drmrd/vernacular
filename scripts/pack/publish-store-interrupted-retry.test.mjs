// @vitest-environment node
import { describe, expect, it } from 'vitest'
import {
  CATALOG_FILE,
  expectRefusal,
  loadFixture,
  memoryStore,
  publish,
  textPath,
} from './publish-store-test-support.mjs'

const TEXT_FILES = ['LICENSE', 'NOTICE', 'CHANGELOG.md']
const STALE_TEXT = Buffer.from('Left behind by an interrupted publish\n')

describe('publishPack after an interrupted publish', () => {
  it('replaces differing text files of a version the catalog does not list', async () => {
    const fixture = await loadFixture()
    const store = memoryStore(
      new Map(TEXT_FILES.map((name) => [textPath(fixture.manifest, name), STALE_TEXT])),
    )

    await publish(store, fixture)

    for (const name of TEXT_FILES) {
      expect(store.files.get(textPath(fixture.manifest, name)), name).toEqual(
        fixture.files.get(name),
      )
    }
    const catalog = JSON.parse(store.files.get(CATALOG_FILE).toString('utf8'))
    expect(catalog.packs.map(({ version }) => version)).toEqual([fixture.manifest.version])
  })

  it.each(TEXT_FILES)('refuses a differing stored %s of a listed version', async (name) => {
    const fixture = await loadFixture()
    const store = memoryStore()
    await publish(store, fixture)
    const path = textPath(fixture.manifest, name)
    store.files.set(path, Buffer.from(STALE_TEXT))

    await expectRefusal(store, () => publish(store, fixture), {
      label: `differing stored ${name}`,
      reason: new RegExp(name.replace('.', '\\.')),
    })
    expect(store.files.get(path)).toEqual(STALE_TEXT)
  })
})

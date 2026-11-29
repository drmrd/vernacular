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
const LISTED_ELSEWHERE = [
  ['nothing', []],
  ['another version of the pack', [{ version: '1.1.0' }]],
  ['another pack', [{ packId: 'parlor-furniture' }]],
]

describe('publishPack after an interrupted publish', () => {
  it.each(LISTED_ELSEWHERE)(
    'replaces differing text files of an unlisted version when the catalog lists %s',
    async (_label, changes) => {
      const fixture = await loadFixture()
      const store = memoryStore()
      for (const change of changes) {
        await publish(store, fixture, { ...fixture.manifest, ...change })
      }
      for (const name of TEXT_FILES) {
        store.files.set(textPath(fixture.manifest, name), Buffer.from(STALE_TEXT))
      }

      await publish(store, fixture)

      for (const name of TEXT_FILES) {
        expect(store.files.get(textPath(fixture.manifest, name)), name).toEqual(
          fixture.files.get(name),
        )
      }
      const { packId, version } = fixture.manifest
      const catalog = JSON.parse(store.files.get(CATALOG_FILE).toString('utf8'))
      expect(catalog.packs).toHaveLength(changes.length + 1)
      expect(catalog.packs).toContainEqual(expect.objectContaining({ packId, version }))
    },
  )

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

// @vitest-environment node
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { publishPack } from './publish-store.mjs'
import {
  expectRefusal,
  loadFixture,
  memoryStore,
  publish,
  STORE_DIR,
} from './publish-store-test-support.mjs'

const KNOWN_ERAS = ['postwar']

function releasedPack(folder) {
  const packDir = fileURLToPath(new URL(`../../public/packs/${folder}`, import.meta.url))
  return { packDir, manifestFile: join(packDir, 'manifest.json') }
}

function publishReleased(store, { packDir, manifestFile }, manifestBytes) {
  return publishPack(
    { packDir, storeDir: STORE_DIR },
    {
      readFile: async (path) => {
        if (path === manifestFile) return manifestBytes
        return path.startsWith(packDir) ? readFile(path) : store.files.get(path)
      },
      writeFile: async (path, bytes) => {
        store.writes.push(path)
        store.files.set(path, Buffer.from(bytes))
      },
    },
  )
}

async function expectChangedCopyRefused(pack, released) {
  const store = memoryStore()
  const changed = Buffer.concat([released, Buffer.from('\n')])

  await expectRefusal(store, () => publishReleased(store, pack, changed), {
    label: 'changed copy',
    reason: /mid-century/,
  })
}

describe('publishPack era values', () => {
  it.each([
    { level: 'pack', packEra: 'gilded-age', assetEra: 'postwar', unknown: /gilded-age/ },
    { level: 'asset', packEra: 'postwar', assetEra: 'mid-century', unknown: /mid-century/ },
  ])(
    'refuses a $level era that is not a period id, names it, and writes nothing',
    async ({ level, packEra, assetEra, unknown }) => {
      const fixture = await loadFixture()
      const store = memoryStore()
      const assets = fixture.manifest.assets.map((asset) => ({ ...asset, eras: KNOWN_ERAS }))
      assets.at(-1).eras = [...KNOWN_ERAS, assetEra]
      const manifest = { ...fixture.manifest, eras: [...KNOWN_ERAS, packEra], assets }

      await expectRefusal(store, () => publish(store, fixture, manifest), {
        label: level,
        reason: unknown,
      })
    },
  )

  it('publishes the released 1.0.0 manifest bytes but refuses a changed copy of them', async () => {
    const pack = releasedPack('vernacular-starter-1.0.0')
    const released = await readFile(pack.manifestFile)
    const releasedStore = memoryStore()

    await publishReleased(releasedStore, pack, released)

    expect([...releasedStore.files.values()]).toContainEqual(released)
    await expectChangedCopyRefused(pack, released)
  })
})

// @vitest-environment node
import { createHash } from 'node:crypto'
import { readdir, readFile } from 'node:fs/promises'
import { join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { publishPack } from './publish-store.mjs'

const FIXTURE_DIR = fileURLToPath(
  new URL('../../tests/fixtures/packs/example-furniture-1.0.0', import.meta.url),
)
const SOURCE_DIR = resolve('history-source-pack')
const STORE_DIR = resolve('history-store')
const SOURCE_MANIFEST_PATH = join(SOURCE_DIR, 'manifest.json')
const CATALOG_PATH = join(STORE_DIR, 'catalog.json')
const NEXT_VERSION = '1.1.0'
const WRONG_HISTORY_VERSION = '0.9.0'
const MALFORMED_JSON = Buffer.from('{"incomplete":')
const NARROWER_LICENSE = 'CC-BY-4.0'
const UNKNOWN_KEY = 'curator'
const UNKNOWN_VALUE = { contact: 'Sam Lee', topics: ['hardware'] }

function jsonBytes(value) {
  return Buffer.from(JSON.stringify(value))
}

async function publication() {
  const entries = await readdir(FIXTURE_DIR, { recursive: true, withFileTypes: true })
  const fixture = new Map(
    await Promise.all(
      entries
        .filter((entry) => entry.isFile())
        .map(async (entry) => {
          const path = join(entry.parentPath, entry.name)
          return [join(SOURCE_DIR, relative(FIXTURE_DIR, path)), await readFile(path)]
        }),
    ),
  )
  const sourceBytes = fixture.get(SOURCE_MANIFEST_PATH)
  const manifest = JSON.parse(sourceBytes.toString('utf8'))
  const files = new Map()
  const writes = []
  const io = {
    readFile: async (path) => fixture.get(path) ?? files.get(path),
    writeFile: async (path, bytes) => {
      writes.push(path)
      files.set(path, Buffer.from(bytes))
    },
  }

  function publish(bytes = sourceBytes, name) {
    fixture.set(SOURCE_MANIFEST_PATH, bytes)
    return publishPack({ packDir: SOURCE_DIR, storeDir: STORE_DIR, name }, io)
  }

  return { files, writes, publish, manifest, sourceBytes }
}

function storedCatalog({ files }) {
  return JSON.parse(files.get(CATALOG_PATH).toString('utf8'))
}

function snapshot({ files }) {
  return new Map([...files].map(([path, bytes]) => [path, Buffer.from(bytes)]))
}

async function expectUnwritten(store, { bytes, reason, name } = {}) {
  const before = snapshot(store)
  const writeCount = store.writes.length

  await expect(store.publish(bytes, name)).rejects.toThrow(reason)

  expect(store.writes).toHaveLength(writeCount)
  expect(store.files).toEqual(before)
}

function addConflictingRecord(store, matchingRecordFirst) {
  const catalog = storedCatalog(store)
  const [matching] = catalog.packs
  const bytes = Buffer.concat([store.sourceBytes, Buffer.from('\n')])
  const sha256 = createHash('sha256').update(bytes).digest('hex')
  store.files.set(join(STORE_DIR, 'manifests', 'sha256', `${sha256}.json`), bytes)
  const conflicting = { ...matching, manifest: { sha256, byteLength: bytes.byteLength } }
  catalog.packs = matchingRecordFirst ? [matching, conflicting] : [conflicting, matching]
  store.files.set(CATALOG_PATH, jsonBytes(catalog))
}

async function firstPublication(name) {
  const store = await publication()
  await store.publish(undefined, name)
  return store
}

async function expectRename(store, name) {
  const expected = snapshot(await firstPublication(name))
  const writeCount = store.writes.length

  await store.publish(undefined, name)

  expect(store.files.get(CATALOG_PATH).toString('utf8')).toBe(
    expected.get(CATALOG_PATH).toString('utf8'),
  )
  expect(store.files).toEqual(expected)
  expect(store.writes.slice(writeCount)).toEqual([CATALOG_PATH])
}

async function expectRepublishUnwritten(store, name) {
  const before = snapshot(store)
  const writeCount = store.writes.length

  await store.publish(undefined, name)

  expect(store.writes).toHaveLength(writeCount)
  expect(store.files).toEqual(before)
}

describe('publishPack catalog history', () => {
  it('applies a new catalog name on an identical republish and changes nothing else', async () => {
    for (const firstName of [undefined, 'Example Library']) {
      const store = await firstPublication(firstName)

      await expectRename(store, 'Renamed Library')
      await expectRepublishUnwritten(store, 'Renamed Library')
      await expectRepublishUnwritten(store, undefined)

      const [{ manifest }] = storedCatalog(store).packs
      store.files.delete(join(STORE_DIR, 'manifests', 'sha256', `${manifest.sha256}.json`))
      await expectUnwritten(store, { name: 'Refused Library', reason: /manifest|missing/i })
    }
  })

  it('keeps an unknown top-level catalog key through a rename and a new version', async () => {
    const store = await firstPublication('Example Library')
    const seeded = { ...storedCatalog(store), [UNKNOWN_KEY]: UNKNOWN_VALUE }
    store.files.set(CATALOG_PATH, jsonBytes(seeded))

    await store.publish(undefined, 'Renamed Library')

    expect(storedCatalog(store)).toEqual({ ...seeded, name: 'Renamed Library' })

    await store.publish(jsonBytes({ ...store.manifest, version: NEXT_VERSION }))

    expect(storedCatalog(store)[UNKNOWN_KEY]).toEqual(UNKNOWN_VALUE)
    expect(storedCatalog(store).packs).toHaveLength(seeded.packs.length + 1)
  })

  it('identifies malformed source manifest JSON before writing', async () => {
    const store = await publication()

    await expectUnwritten(store, { bytes: MALFORMED_JSON, reason: /manifest\.json/i })
  })

  it('identifies malformed catalog JSON before writing', async () => {
    const store = await publication()
    store.files.set(CATALOG_PATH, MALFORMED_JSON)

    await expectUnwritten(store, { reason: /catalog\.json/i })
  })

  it.each([true, false])(
    'refuses duplicate records for the incoming identity (matching record first: %s)',
    async (matchingRecordFirst) => {
      const store = await publication()
      await store.publish()
      addConflictingRecord(store, matchingRecordFirst)

      await expectUnwritten(store)
    },
  )

  it('refuses a new version when a historical manifest has a different byte length', async () => {
    const store = await publication()
    await store.publish()
    const catalog = storedCatalog(store)
    const [historical] = catalog.packs
    historical.manifest.byteLength += 1
    store.files.set(CATALOG_PATH, jsonBytes(catalog))

    await expectUnwritten(store, {
      bytes: jsonBytes({ ...store.manifest, version: NEXT_VERSION }),
      reason: `${historical.manifest.sha256}.json`,
    })
  })

  it('refuses a new version when a historical manifest has a different identity', async () => {
    const store = await publication()
    await store.publish()
    const catalog = storedCatalog(store)
    const [historical] = catalog.packs
    historical.version = WRONG_HISTORY_VERSION
    store.files.set(CATALOG_PATH, jsonBytes(catalog))

    await expectUnwritten(store, {
      bytes: jsonBytes({ ...store.manifest, version: NEXT_VERSION }),
      reason: `${historical.manifest.sha256}.json`,
    })
  })

  it('retries an older version after a later version broadened the rights', async () => {
    const store = await publication()
    const older = structuredClone(store.manifest)
    const [sofa] = older.assets
    sofa.license = NARROWER_LICENSE
    const olderBytes = jsonBytes(older)
    await store.publish(olderBytes)
    await store.publish(jsonBytes({ ...store.manifest, version: NEXT_VERSION }))
    const before = snapshot(store)
    const writeCount = store.writes.length

    await store.publish(olderBytes)

    expect(storedCatalog(store).packs.map(({ version }) => version)).toEqual([
      NEXT_VERSION,
      older.version,
    ])
    expect(store.writes).toHaveLength(writeCount)
    expect(store.files).toEqual(before)
  })
})

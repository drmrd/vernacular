import { afterEach, describe, expect, it, vi } from 'vitest'
import { validatePackManifest } from '../core'
import { InMemoryAssetCache } from '../storage'
import { EXTRA_PACKS_PARAM } from './extra-dev-packs'
import { extraPackProblem, warnAboutUnloadableExtraPacks } from './extra-pack-check'
import {
  SAMPLE_PACK_FOLDER,
  SAMPLE_PACK_SCOPE,
  serveSampleExtraPack,
} from './extra-pack-test-support'
import { servePublicFiles } from './serve-public-files-test-support'

// jsdom has no IndexedDB, so the user library index is an empty stand-in; the test is about the warning.
vi.mock('../storage/indexeddb/indexeddb-user-library-index', () => {
  class IndexedDbUserLibraryIndex {
    async list() {
      return []
    }
    async add() {}
  }
  return Object.fromEntries([['IndexedDbUserLibraryIndex', IndexedDbUserLibraryIndex]])
})

const HTTP_NOT_FOUND = 404
const HTTP_OK = 200
const BROKEN_PACK_FOLDER = 'broken-pack-1.0.0'
const REPEATED_BROKEN_PACK_FOLDER = 'repeated-broken-pack-1.0.0'

function answerWith(body: string, status: number): typeof fetch {
  return vi.fn(async () => new Response(body, { status }))
}

async function sampleManifestWithoutPackId(): Promise<Record<string, unknown>> {
  const response = await serveSampleExtraPack(SAMPLE_PACK_FOLDER)(
    `/packs/${SAMPLE_PACK_FOLDER}/manifest.json`,
  )
  const manifest = (await response.json()) as Record<string, unknown>
  delete manifest['packId']
  return manifest
}

describe('the check of an extra pack', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    window.history.replaceState(null, '', '/')
  })

  it('finds no problem in a valid format 2 pack', async () => {
    const problem = await extraPackProblem(
      SAMPLE_PACK_FOLDER,
      serveSampleExtraPack(SAMPLE_PACK_FOLDER),
    )

    expect(problem).toBeUndefined()
  })

  it('names the first failing manifest rule', async () => {
    const manifest = await sampleManifestWithoutPackId()

    const problem = await extraPackProblem(
      SAMPLE_PACK_FOLDER,
      answerWith(JSON.stringify(manifest), HTTP_OK),
    )

    expect(problem).toBe(validatePackManifest(manifest).errors[0])
  })

  it('reports a missing manifest with its HTTP status', async () => {
    const problem = await extraPackProblem(BROKEN_PACK_FOLDER, answerWith('', HTTP_NOT_FOUND))

    expect(problem).toBe('manifest.json was not found (HTTP 404)')
  })

  it.each(['text/html', 'text/html; charset=utf-8', 'Text/HTML; charset=UTF-8'])(
    'reports an HTML page answered with status 200 and content type %s as a missing manifest',
    async (contentType) => {
      const appShellFallback: typeof fetch = vi.fn(
        async () =>
          new Response('<!doctype html><title>Vernacular</title>', {
            status: HTTP_OK,
            headers: new Headers([['content-type', contentType]]),
          }),
      )

      const problem = await extraPackProblem(BROKEN_PACK_FOLDER, appShellFallback)

      expect(problem).toBe(
        'manifest.json was not found (the server returned an HTML page; check the folder name under public/packs)',
      )
    },
  )

  it('reports a manifest that is not JSON', async () => {
    const problem = await extraPackProblem(
      BROKEN_PACK_FOLDER,
      answerWith('<!doctype html><title>Not here</title>', HTTP_OK),
    )

    expect(problem).toBe('manifest.json is not valid JSON')
  })

  it('reports a manifest that could not be fetched', async () => {
    const rejecting: typeof fetch = vi.fn(async () => {
      throw new TypeError('network down')
    })

    const problem = await extraPackProblem(BROKEN_PACK_FOLDER, rejecting)

    expect(problem).toBe('manifest.json could not be fetched')
  })

  it('warns once, naming only the pack that cannot load, when another pack loads', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const sample = serveSampleExtraPack(SAMPLE_PACK_FOLDER)
    const brokenAndSample: typeof fetch = vi.fn(async (input) =>
      String(input).includes(BROKEN_PACK_FOLDER)
        ? new Response('', { status: HTTP_NOT_FOUND })
        : sample(String(input)),
    )

    await warnAboutUnloadableExtraPacks([BROKEN_PACK_FOLDER, SAMPLE_PACK_FOLDER], brokenAndSample)

    expect(warn.mock.calls).toEqual([
      ['Extra pack "broken-pack-1.0.0" was not loaded: manifest.json was not found (HTTP 404)'],
    ])
  })

  it('does not warn for a pack that loads', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)

    await warnAboutUnloadableExtraPacks(
      [SAMPLE_PACK_FOLDER],
      serveSampleExtraPack(SAMPLE_PACK_FOLDER),
    )

    expect(warn).not.toHaveBeenCalled()
  })

  it('warns about a requested extra pack that cannot load and still lists the starter pack', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    vi.stubGlobal('fetch', servePublicFiles())
    window.history.replaceState(null, '', `/?${EXTRA_PACKS_PARAM}=${BROKEN_PACK_FOLDER}`)
    vi.resetModules()

    const { createAssetLibrary } = await import('./create-asset-library-registry')

    const { registry } = createAssetLibrary(new InMemoryAssetCache())
    const items = await registry.list()

    await vi.waitFor(() => {
      expect(warn).toHaveBeenCalledWith(
        'Extra pack "broken-pack-1.0.0" was not loaded: manifest.json was not found (HTTP 404)',
      )
    })
    expect(items.map((item) => item.reference.scope)).toContain('pack:vernacular-starter@1.1.1')
  })

  it('warns once per broken extra pack however many times the library is created', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const fetchSpy = vi.fn(servePublicFiles())
    vi.stubGlobal('fetch', fetchSpy)
    window.history.replaceState(null, '', `/?${EXTRA_PACKS_PARAM}=${REPEATED_BROKEN_PACK_FOLDER}`)
    vi.resetModules()
    const freshModule = await import('./create-asset-library-registry')

    freshModule.createAssetLibrary(new InMemoryAssetCache())
    freshModule.createAssetLibrary(new InMemoryAssetCache())
    freshModule.createAssetLibrary(new InMemoryAssetCache())

    const manifestUrl = `/packs/${REPEATED_BROKEN_PACK_FOLDER}/manifest.json`
    expect(fetchSpy.mock.calls.filter(([input]) => String(input) === manifestUrl)).toHaveLength(1)
    await vi.waitFor(() => {
      expect(warn).toHaveBeenCalled()
    })
    expect(warn.mock.calls).toEqual([
      [
        `Extra pack "${REPEATED_BROKEN_PACK_FOLDER}" was not loaded: manifest.json was not found (HTTP 404)`,
      ],
    ])
  })
})

describe('the asset library with a broken extra pack', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    window.history.replaceState(null, '', '/')
  })

  it.each([
    ['an HTML page answered with status 200', '<!doctype html><title>Vernacular</title>'],
    ['a malformed JSON body', '{'],
  ])(
    'still lists the starter and the good extra pack items when another extra pack answers %s',
    async (_description, body) => {
      vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const sample = serveSampleExtraPack(SAMPLE_PACK_FOLDER)
      const publicFiles = servePublicFiles()
      vi.stubGlobal(
        'fetch',
        vi.fn(async (input: RequestInfo | URL) => {
          const url = String(input)
          if (url.includes(BROKEN_PACK_FOLDER)) return new Response(body, { status: HTTP_OK })
          return url.includes(SAMPLE_PACK_FOLDER) ? sample(url) : publicFiles(input)
        }),
      )
      window.history.replaceState(
        null,
        '',
        `/?${EXTRA_PACKS_PARAM}=${BROKEN_PACK_FOLDER},${SAMPLE_PACK_FOLDER}`,
      )
      vi.resetModules()
      const { createAssetLibrary } = await import('./create-asset-library-registry')

      const { registry } = createAssetLibrary(new InMemoryAssetCache())
      const scopes = (await registry.list()).map((item) => item.reference.scope)

      expect(scopes).toContain('pack:vernacular-starter@1.1.1')
      expect(scopes).toContain(SAMPLE_PACK_SCOPE)
    },
  )
})

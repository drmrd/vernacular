import { readdirSync } from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { selectors } from './journeys/support'
import { startOfflineShellServer, type OfflineShellServer } from './offline-shell-server'

// The application opens at any project address after one online visit, with the server gone.
// The worker keeps the shell, the built files, and the newest pack version in one cache per build.

test.use({ serviceWorkers: 'allow' })

const DIST_FOLDER = path.resolve('dist')
const SHELL_CACHE_PREFIX = 'vernacular-shell-'
const PACK_FOLDER_PATTERN = /^(.+)-(\d+)\.(\d+)\.(\d+)$/

interface PackFolder {
  readonly name: string
  readonly folder: string
  readonly version: readonly number[]
}

function listFiles(folder: string): string[] {
  return readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(DIST_FOLDER, path.join(entry.parentPath, entry.name)))
    .map((file) => file.split(path.sep).join('/'))
}

function packFolders(): PackFolder[] {
  return readdirSync(path.join(DIST_FOLDER, 'packs')).flatMap((folder) => {
    const match = PACK_FOLDER_PATTERN.exec(folder)
    if (match === null) return []
    const version = [match[2], match[3], match[4]].map(Number)
    return [{ name: match[1] as string, folder, version }]
  })
}

function compareVersions(left: readonly number[], right: readonly number[]): number {
  const index = left.findIndex((part, position) => part !== right[position])
  return index === -1 ? 0 : (left[index] as number) - (right[index] as number)
}

function isNewestOfItsName(pack: PackFolder, all: readonly PackFolder[]): boolean {
  return all
    .filter((other) => other.name === pack.name)
    .every((other) => compareVersions(pack.version, other.version) >= 0)
}

function packAssetAddresses(packs: readonly PackFolder[]): string[] {
  const folders = new Set(packs.map((pack) => pack.folder))
  return listFiles(path.join(DIST_FOLDER, 'packs'))
    .filter((file) => folders.has(file.split('/')[1] as string) && file.split('/')[2] === 'assets')
    .map((file) => `/${file}`)
}

async function failedFetches(page: Page, addresses: readonly string[]): Promise<string[]> {
  return page.evaluate(async (urls) => {
    const outcomes = await Promise.all(
      urls.map(async (url) => {
        try {
          return (await fetch(url)).ok ? undefined : url
        } catch {
          return url
        }
      }),
    )
    return outcomes.filter((url): url is string => url !== undefined)
  }, addresses)
}

async function fetchRejects(page: Page, address: string): Promise<boolean> {
  return page.evaluate(async (url) => {
    try {
      await fetch(url)
      return false
    } catch {
      return true
    }
  }, address)
}

test.describe('Offline application shell', () => {
  let server: OfflineShellServer

  test.beforeEach(async () => {
    server = await startOfflineShellServer(DIST_FOLDER)
  })

  test.afterEach(async () => {
    await server.stop()
  })

  test('opens the application with the server stopped', async ({ page, context }) => {
    const packs = packFolders()
    const newestPacks = packs.filter((pack) => isNewestOfItsName(pack, packs))
    const olderPacks = packs.filter((pack) => !newestPacks.includes(pack))

    await page.goto(`${server.origin}/`)
    await expect(selectors.planCanvas(page)).toBeVisible()
    await page.evaluate(() => navigator.serviceWorker.ready)
    await server.stop()

    await test.step('a reload shows the plan canvas', async () => {
      await page.reload()
      await expect(selectors.planCanvas(page)).toBeVisible()
    })

    await test.step('a new page at the projects address shows the projects list', async () => {
      const fresh = await context.newPage()
      await fresh.goto(`${server.origin}/#/projects`)
      await expect(selectors.projectsPage(fresh)).toBeVisible()
      await fresh.close()
    })

    await test.step('every built file, pack manifest, and newest pack asset is fetched', async () => {
      const builtFiles = listFiles(path.join(DIST_FOLDER, 'assets')).map((file) => `/${file}`)
      const manifests = packs.map((pack) => `/packs/${pack.folder}/manifest.json`)
      const addresses = [...builtFiles, ...manifests, ...packAssetAddresses(newestPacks)]
      expect(builtFiles.length).toBeGreaterThan(0)
      expect(await failedFetches(page, addresses)).toEqual([])
    })

    await test.step('an asset of an older pack version is not kept', async () => {
      const [older] = packAssetAddresses(olderPacks)
      expect(older, 'the build holds an older pack version with its own asset').toBeDefined()
      expect(await fetchRejects(page, older as string)).toBe(true)
    })

    await test.step('one shell cache holds nothing of an older pack version', async () => {
      const names = await page.evaluate(() => caches.keys())
      const shellNames = names.filter((name) => name.startsWith(SHELL_CACHE_PREFIX))
      expect(shellNames).toHaveLength(1)
      const keys = await page.evaluate(async (name) => {
        const cache = await caches.open(name)
        return (await cache.keys()).map((request) => new URL(request.url).pathname)
      }, shellNames[0] as string)
      const olderOnly = new Set(packAssetAddresses(olderPacks))
      expect(keys.filter((key) => olderOnly.has(key))).toEqual([])
    })
  })
})

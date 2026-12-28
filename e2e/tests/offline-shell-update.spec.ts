import { cp, mkdtemp, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { stampDist } from '../../scripts/build/stamp-service-worker.mjs'
import { selectors } from './journeys/support'
import { waitForLiveCanvasReady } from './live-pane-frames'
import { configureGpuChromiumOnMac } from './live-webgpu'
import { startOfflineShellServer, type OfflineShellServer } from './offline-shell-server'

// A new build takes over at the next start: the page shows the new document at once, the new
// worker waits while the old page is open, and it replaces the old cache once every page is closed.

test.use({ serviceWorkers: 'allow' })
configureGpuChromiumOnMac()

const DIST_FOLDER = path.resolve('dist')
const SHELL_CACHE_PREFIX = 'vernacular-shell-'
const MARKER_NAME = 'offline-shell-marker'
const MARKER_VALUE = 'second'
const PLACEHOLDER_LITERAL = `'__VERNACULAR_PRECACHE_MANIFEST__'`
// The stamp step writes the list as one quoted JSON string; this finds it again in a stamped copy.
const STAMPED_LITERAL = /"\{\\"buildHash\\":.*?\}\]\}"/s

async function putMarkerInDocument(folder: string): Promise<void> {
  const documentPath = path.join(folder, 'index.html')
  const html = await readFile(documentPath, 'utf8')
  const marker = `<meta name="${MARKER_NAME}" content="${MARKER_VALUE}">`
  await writeFile(
    documentPath,
    html.replace('</head>', () => `${marker}</head>`),
  )
}

async function restorePlaceholder(folder: string): Promise<void> {
  const workerPath = path.join(folder, 'service-worker.js')
  const source = await readFile(workerPath, 'utf8')
  await writeFile(
    workerPath,
    source.replace(STAMPED_LITERAL, () => PLACEHOLDER_LITERAL),
  )
}

// A real build gives a changed chunk a new name. This renames each chunk, the 3D renderer among
// them, and each reference to one, so that only the cache of the second build holds them.
async function renameChunks(folder: string): Promise<void> {
  const assets = path.join(folder, 'assets')
  const chunks = (await readdir(assets)).filter((name) => name.endsWith('.js'))
  const renamed = chunks.map((name) => [name, name.replace(/\.js$/, '-next.js')] as const)
  const documents = [path.join(folder, 'index.html')]
  for (const name of await readdir(assets)) {
    if (/\.(js|css)$/.test(name)) documents.push(path.join(assets, name))
  }
  for (const file of documents) {
    let source = await readFile(file, 'utf8')
    for (const [from, to] of renamed) source = source.replaceAll(from, to)
    await writeFile(file, source)
  }
  for (const [from, to] of renamed) await rename(path.join(assets, from), path.join(assets, to))
}

async function makeSecondBuild(folder: string): Promise<void> {
  await cp(DIST_FOLDER, folder, { recursive: true })
  await putMarkerInDocument(folder)
  await renameChunks(folder)
  await restorePlaceholder(folder)
  await stampDist(folder)
}

function shellCacheCount(page: Page): Promise<number> {
  return page.evaluate(
    async (prefix) => (await caches.keys()).filter((name) => name.startsWith(prefix)).length,
    SHELL_CACHE_PREFIX,
  )
}

function hasWaitingWorker(page: Page): Promise<boolean> {
  return page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration()
    return registration?.waiting != null
  })
}

test.describe('Offline application shell takeover', () => {
  test.skip(
    ({ browserName }) => browserName !== 'chromium',
    'ADR-0242: the takeover is checked on Chromium only; unit tests cover the lifecycle logic.',
  )

  let secondBuildFolder: string | undefined
  let startedServer: OfflineShellServer | undefined

  test.beforeAll(async () => {
    secondBuildFolder = await mkdtemp(path.join(tmpdir(), 'vernacular-second-build-'))
    await makeSecondBuild(secondBuildFolder)
  })

  test.afterAll(async () => {
    if (secondBuildFolder !== undefined) {
      await rm(secondBuildFolder, { recursive: true, force: true })
    }
  })

  test.beforeEach(async () => {
    startedServer = await startOfflineShellServer(DIST_FOLDER)
  })

  test.afterEach(async () => {
    await startedServer?.stop()
    startedServer = undefined
  })

  test('a new build waits, then replaces the old cache at the next start', async ({
    page,
    context,
  }) => {
    if (startedServer === undefined) throw new Error('the offline shell server did not start')
    const server = startedServer
    if (secondBuildFolder === undefined) throw new Error('the second build folder was not made')
    const nextBuildFolder = secondBuildFolder
    const marker = (target: Page) => target.locator(`meta[name="${MARKER_NAME}"]`)

    await page.goto(`${server.origin}/`)
    await expect(selectors.planCanvas(page)).toBeVisible()
    await page.evaluate(() => navigator.serviceWorker.ready)
    await expect(marker(page)).toHaveCount(0)

    await server.restart(nextBuildFolder)
    await page.reload()

    await test.step('the reload shows the new document, a worker waits, two caches exist', async () => {
      await expect(marker(page)).toHaveAttribute('content', MARKER_VALUE)
      await expect.poll(() => hasWaitingWorker(page)).toBe(true)
      await expect.poll(() => shellCacheCount(page)).toBe(2)
    })

    const fresh =
      await test.step('a new page after every page closed holds one cache', async () => {
        await Promise.all(context.pages().map((open) => open.close()))
        const next = await context.newPage()
        await next.goto(`${server.origin}/`)
        await expect.poll(() => shellCacheCount(next)).toBe(1)
        return next
      })

    await test.step('with the server stopped the new build still opens', async () => {
      await server.stop()
      await fresh.reload()
      await expect(marker(fresh)).toHaveAttribute('content', MARKER_VALUE)
      await expect(selectors.planCanvas(fresh)).toBeVisible()
    })
  })

  test('the 3D view opens offline while the new build waits', async ({ page }) => {
    if (startedServer === undefined) throw new Error('the offline shell server did not start')
    if (secondBuildFolder === undefined) throw new Error('the second build folder was not made')
    const server = startedServer

    await page.goto(`${server.origin}/`)
    await expect(selectors.planCanvas(page)).toBeVisible()
    await page.evaluate(() => navigator.serviceWorker.ready)
    await server.restart(secondBuildFolder)
    await page.reload()
    await expect(selectors.planCanvas(page)).toBeVisible()
    await expect.poll(() => hasWaitingWorker(page)).toBe(true)
    await server.stop()

    await page.getByRole('button', { name: '3D view' }).click()
    await waitForLiveCanvasReady(page)
  })
})

import { test, expect, type Browser, type Page } from '@playwright/test'
import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'

import {
  CUBE_FIXTURE,
  importCubeFurniture,
  MODEL_TIMEOUT_MS,
  placeInPlanCenter,
  showsLoadedModel,
  waitForLoadedModel,
} from './furniture-model-steps'
import { settledSceneCanvas } from './scene-helpers'
import {
  chooseFromProjectMenu,
  projectIdOfAddress,
  selectors,
  webFontsSettled,
} from './journeys/support'

// A project that comes from another browser names its furniture models by content hash. Its folder
// can carry the model file, or the file can be missing and come later through an import. Either way
// the piece shows its real mesh in the live 3D preview, with no reload. Each journey makes the plan
// file in one browser profile and opens it in another one, whose storage is empty.
//
// Runs only in the GPU `scene-webgl` Playwright project and self-skips without WebGPU.

const PLAN_FILE = 'vernacular.json'
// The folder that stands for one on the owner's disk. It lies outside the folders of the projects.
const OUTSIDE_FOLDER = 'on-the-disk'
const TWO_PROFILES_TIMEOUT_MS = 90_000

async function skipWithoutWebGpu(page: Page): Promise<void> {
  const hasWebGpu = await page.evaluate(() => 'gpu' in navigator)
  test.skip(!hasWebGpu, 'The live 3D preview requires WebGPU; self-skips without navigator.gpu.')
}

// Places the cube in a profile of its own and gives the text of the plan file that this stores.
async function planFileWithTheCube(browser: Browser): Promise<string> {
  const context = await browser.newContext()
  const page = await context.newPage()
  await page.goto('/?e2e-storage')
  await webFontsSettled(page)
  await placeInPlanCenter(page, await importCubeFurniture(page))
  const id = await projectIdOfAddress(page)
  let text = ''
  await expect
    .poll(async () => {
      const files = await page.evaluate(
        (projectId) =>
          window
            .vernacularE2eStorage!.storedFilesOfProject(projectId)
            .catch((): Record<string, string> => ({})),
        id,
      )
      text = files[`${id}/${PLAN_FILE}`] ?? ''
      return text
    })
    .toContain(await cubeHash())
  await context.close()
  return text
}

async function cubeHash(): Promise<string> {
  return createHash('sha256')
    .update(await readFile(CUBE_FIXTURE))
    .digest('hex')
}

interface FolderContent {
  readonly folder: string
  readonly planFile: string
  readonly text: string
  readonly hash: string
  readonly model: number[]
}

// Writes the project folder into the private file system of the page and lets the directory picker
// answer with it. No test can press the native picker; the handle is a real one.
async function answerThePickerWithFolder(page: Page, content: FolderContent): Promise<void> {
  await page.evaluate(async ({ folder, planFile, text, hash, model }) => {
    const root = await navigator.storage.getDirectory()
    const picked = await root.getDirectoryHandle(folder, { create: true })
    const write = async (dir: FileSystemDirectoryHandle, name: string, data: string | number[]) => {
      const file = await dir.getFileHandle(name, { create: true })
      const stream = await file.createWritable()
      await stream.write(typeof data === 'string' ? data : new Uint8Array(data))
      await stream.close()
    }
    await write(picked, planFile, text)
    await write(await picked.getDirectoryHandle('assets', { create: true }), hash, model)
    window.showDirectoryPicker = () => Promise.resolve(picked)
  }, content)
}

test('a folder project shows the model that only its folder holds', async ({ browser, page }) => {
  test.setTimeout(TWO_PROFILES_TIMEOUT_MS)
  await page.goto('/?e2e=1')
  await webFontsSettled(page)
  await skipWithoutWebGpu(page)
  const text = await planFileWithTheCube(browser)
  const model = [...(await readFile(CUBE_FIXTURE))]
  const hash = await cubeHash()
  await answerThePickerWithFolder(page, {
    folder: OUTSIDE_FOLDER,
    planFile: PLAN_FILE,
    text,
    hash,
    model,
  })

  await chooseFromProjectMenu(page, 'Open folder')
  await expect(page.getByRole('option', { name: /cube/ })).toHaveCount(1)
  await settledSceneCanvas(page)

  await waitForLoadedModel(page)
})

test('an import of the missing model file replaces the box of a failed model without a reload', async ({
  browser,
  page,
}, testInfo) => {
  test.setTimeout(TWO_PROFILES_TIMEOUT_MS)
  await page.goto('/?e2e=1')
  await webFontsSettled(page)
  await skipWithoutWebGpu(page)
  const planFile = testInfo.outputPath('house-without-its-model.json')
  await writeFile(planFile, await planFileWithTheCube(browser))

  const chooser = page.waitForEvent('filechooser')
  await chooseFromProjectMenu(page, 'Import file')
  await (await chooser).setFiles(planFile)
  await expect(page.getByRole('option', { name: /cube/ })).toHaveCount(1)
  // The report of the failed load is the state to wait for: before it, a box also shows.
  const failed = page.waitForEvent('console', {
    predicate: (message) => message.text().startsWith('Failed to load furniture model'),
    timeout: MODEL_TIMEOUT_MS,
  })
  await settledSceneCanvas(page)
  await failed
  expect(await showsLoadedModel(page)).toBe(false)

  await importCubeFurniture(page)

  await waitForLoadedModel(page)
  await expect(selectors.threeDRegion(page)).toBeVisible()
})

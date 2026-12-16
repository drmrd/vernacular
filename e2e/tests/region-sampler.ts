import { expect, type Page } from '@playwright/test'
import { logReading } from './scene-helpers'
import type { Region } from './frame-pixels'

// Watches one region of the live 3D canvas in every frame the page draws, from inside the page. A
// screenshot loop sees about ten frames a second, so it can miss a short change; this reads
// the frames the page draws. Each reading is a small color signature of the region, and a
// frame is classified by how near its signature lies to the signature of a known state, such
// as a shut door and an open door. It only reads pixels and never writes app state, and it never
// asks for a frame, so it reads only the frames the app chose to draw.
//
// The canvas keeps no drawing buffer between frames, so it can be read only in the task that drew
// it. The test-only renderer probe behind `?e2e` writes the running frame count onto the canvas
// right after each draw, and a mutation observer on that attribute runs in the same task, while
// the pixels are still there. It copies each drawn frame into a snapshot, which samplers read. An
// idle view draws nothing and shows its last frame, so the snapshot is also what an idle view shows.

// One reading: the red, green, and blue values of a coarse grid over the region.
export type Signature = readonly number[]

// The coarse grid is this many cells on a side.
const GRID_CELLS = 16
// The bytes of one pixel in the canvas data: red, green, blue, and alpha.
const RGBA_STRIDE = 4

// A frame is "between" two states when it lies at least this far from each of them, in mean
// channel codes. The shut and open door signatures lie about 11 apart, so a part-swung leaf
// clears this margin while the noise of a settled frame (none in practice) does not.
const BETWEEN_MARGIN = 2

interface SamplerState {
  running: boolean
  samples: number[][]
}

// The page's copy of the last drawn frame. The canvas number changes when a new canvas mounts,
// and is 0 before any frame is drawn. Each listener runs once per drawn frame, after the copy.
interface FrameKeeper {
  canvasNumber: number
  readonly listeners: Set<() => void>
  readonly read: (region: Region) => number[]
}

// Several samplers can run at once, each under its own name, and they read in the same frames.
interface SamplerWindow {
  journeyRegionSamplers?: Record<string, SamplerState>
  journeyFrameKeeper?: FrameKeeper
}

// The name a sampler takes when the caller needs only one.
const PRIMARY = 'primary'

// The canvas is matched again on every frame, so a sampler started before a view switch keeps
// reading across the switch, when the 3D canvas unmounts and a new one mounts.
const CANVAS_SELECTOR = '[aria-label*="3D preview" i] canvas'

// The attribute the renderer probe writes onto the canvas after each drawn frame.
const FRAMES_ATTRIBUTE = 'data-renderer-frames'

interface KeeperInput {
  readonly cells: number
  readonly selector: string
  readonly attribute: string
  readonly stride: number
}

function keepFramesInPage({ cells, selector, attribute, stride }: KeeperInput): void {
  const snapshot = document.createElement('canvas')
  const probe = document.createElement('canvas')
  probe.width = cells
  probe.height = cells
  const copy = snapshot.getContext('2d')
  const context = probe.getContext('2d', { willReadFrequently: true })
  if (copy === null || context === null) throw new Error('no 2d context for the frame keeper')
  let scale = 1
  const read = ({ x, y, w, h }: Region): number[] => {
    context.clearRect(0, 0, cells, cells)
    context.drawImage(snapshot, x * scale, y * scale, w * scale, h * scale, 0, 0, cells, cells)
    const { data } = context.getImageData(0, 0, cells, cells)
    return Array.from(data).filter((_, at) => at % stride !== stride - 1)
  }
  const keeper: FrameKeeper = { canvasNumber: 0, listeners: new Set(), read }
  ;(window as unknown as SamplerWindow).journeyFrameKeeper = keeper
  let current: Node | null = null
  const keep = (canvas: HTMLCanvasElement): void => {
    if (canvas !== current) keeper.canvasNumber += 1
    current = canvas
    if (snapshot.width !== canvas.width) snapshot.width = canvas.width
    if (snapshot.height !== canvas.height) snapshot.height = canvas.height
    copy.clearRect(0, 0, snapshot.width, snapshot.height)
    copy.drawImage(canvas, 0, 0)
    scale = canvas.width / canvas.clientWidth
    for (const listener of keeper.listeners) listener()
  }
  const isShown = (node: Node): node is HTMLCanvasElement =>
    node instanceof HTMLCanvasElement && node.matches(selector) && node.clientWidth > 0
  new MutationObserver((records) => {
    const drawn = records.map(({ target }) => target).filter(isShown)
    const canvas = drawn.at(-1)
    if (canvas !== undefined) keep(canvas)
  }).observe(document, { subtree: true, attributes: true, attributeFilter: [attribute] })
}

// Each reading starts with the number of the canvas it came from, so that the blank readings of
// a canvas that has not drawn yet can be told from blank readings in the middle of one that has.
function startInPage(regions: Record<string, Region>): void {
  const keeper = (window as unknown as SamplerWindow).journeyFrameKeeper
  if (keeper === undefined) throw new Error('no frame keeper: call keepDrawnFrames before loading')
  const registry = ((window as unknown as SamplerWindow).journeyRegionSamplers ??= {})
  const states = Object.keys(regions).map((name) => {
    const state: SamplerState = { running: true, samples: [] }
    registry[name] = state
    return { state, region: regions[name] as Region }
  })
  const listener = (): void => {
    if (!states.some(({ state }) => state.running)) keeper.listeners.delete(listener)
    for (const { state, region } of states)
      if (state.running) state.samples.push([keeper.canvasNumber, ...keeper.read(region)])
  }
  keeper.listeners.add(listener)
}

function stopInPage(names: string[]): number[][][] {
  const registry = (window as unknown as SamplerWindow).journeyRegionSamplers ?? {}
  const states = names.map((name) => registry[name])
  for (const state of states) if (state !== undefined) state.running = false
  return states.map((state) => state?.samples ?? [])
}

// The region as it reads in the last drawn frame, or no values before the first drawn frame.
function latestInPage(region: Region): number[] {
  const keeper = (window as unknown as SamplerWindow).journeyFrameKeeper
  if (keeper === undefined) throw new Error('no frame keeper: call keepDrawnFrames before loading')
  return keeper.canvasNumber === 0 ? [] : keeper.read(region)
}

function afterTwoFrames(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
  })
}

// Keeps a copy of each frame the live 3D canvas draws, for the samplers to read. Call it before
// the page loads, and load the page with `?e2e`, which turns on the renderer probe it listens to.
export async function keepDrawnFrames(page: Page): Promise<void> {
  await page.addInitScript(keepFramesInPage, {
    cells: GRID_CELLS,
    selector: CANVAS_SELECTOR,
    attribute: FRAMES_ATTRIBUTE,
    stride: RGBA_STRIDE,
  })
}

// Starts reading the region (in canvas pixels) in every drawn frame until stopSampling.
export async function startSampling(
  page: Page,
  region: Region,
  name: string = PRIMARY,
): Promise<void> {
  await startSamplingTogether(page, { [name]: region })
}

// Starts one sampler for each named region. They read in the same frames, so the nth reading of
// one is the nth reading of every other, which lets a journey tell that two things moved together.
export async function startSamplingTogether(
  page: Page,
  regions: Record<string, Region>,
): Promise<void> {
  await page.evaluate(startInPage, regions)
}

// A canvas that has not drawn yet reads as all zeros, and says nothing about the door, so those
// readings are dropped. They can only come before the first drawn reading of a canvas, such as
// the first frames of one that has just mounted. A blank reading after a drawn one on the same
// canvas most likely means that the drawing buffer was cleared before the sampler read it,
// which would leave frames unread, perhaps the very frame a journey looks for, so it fails here. The count of blank readings before the first drawn one is printed.
function drawn(samples: readonly number[][]): Signature[] {
  const readings: Signature[] = []
  const seen = new Set<number>()
  let blankBefore = 0
  let blankAfter = 0
  for (const [canvasNumber = 0, ...signature] of samples) {
    if (signature.some((value) => value !== 0)) {
      seen.add(canvasNumber)
      readings.push(signature)
    } else if (seen.has(canvasNumber)) blankAfter += 1
    else blankBefore += 1
  }
  logReading(
    'sampler',
    `${readings.length} drawn readings, ${blankBefore} blank before the first drawn one`,
  )
  expect(blankAfter, 'blank readings after the first drawn one of a canvas').toBe(0)
  return readings
}

// Stops reading and returns every reading taken since startSampling, in order.
export async function stopSampling(page: Page, name: string = PRIMARY): Promise<Signature[]> {
  const [readings] = await stopSamplingTogether(page, [name])
  return readings ?? []
}

// Stops the named samplers in the same instant and returns each one's readings, in the order
// of the names.
export async function stopSamplingTogether(page: Page, names: string[]): Promise<Signature[][]> {
  return (await page.evaluate(stopInPage, names)).map(drawn)
}

// One reading of the region as the canvas shows it, once any frame already asked for is drawn. It
// reads the last drawn frame, which an idle view still shows, and asks for no frame itself.
export async function signatureOf(page: Page, region: Region): Promise<Signature> {
  await page.evaluate(afterTwoFrames)
  const latest = await page.evaluate(latestInPage, region)
  if (!latest.some((value) => value !== 0)) throw new Error('the 3D canvas drew no frame to read')
  return latest
}

// The mean absolute difference between two readings, in channel codes (0..255).
export function signatureDistance(a: Signature, b: Signature): number {
  const total = a.reduce((sum, value, at) => sum + Math.abs(value - (b[at] ?? 0)), 0)
  return total / a.length
}

// For each reading, whether it lies away from both end states, in the order read.
export function betweenFlags(
  readings: readonly Signature[],
  first: Signature,
  second: Signature,
): boolean[] {
  return readings.map(
    (reading) =>
      signatureDistance(reading, first) > BETWEEN_MARGIN &&
      signatureDistance(reading, second) > BETWEEN_MARGIN,
  )
}

// The readings that lie away from both end states: the frames of a leaf that is part way.
export function framesBetween(
  readings: readonly Signature[],
  first: Signature,
  second: Signature,
): Signature[] {
  const flags = betweenFlags(readings, first, second)
  return readings.filter((_, at) => flags[at])
}

// How far the closest reading lies from a state, in channel codes, or Infinity with no readings.
// A journey that must never show a state prints it, to show how far the readings stay from the
// margin that counts as showing it.
export function closestApproach(readings: readonly Signature[], state: Signature): number {
  return Math.min(Infinity, ...readings.map((reading) => signatureDistance(reading, state)))
}

// How close the readings that count as between two states come to counting as one of them: the
// smallest distance to the nearer end state, which must stay above the margin.
export function betweenClearance(
  readings: readonly Signature[],
  first: Signature,
  second: Signature,
): number {
  return Math.min(
    Infinity,
    ...framesBetween(readings, first, second).map((reading) =>
      Math.min(signatureDistance(reading, first), signatureDistance(reading, second)),
    ),
  )
}

// The distance below which a reading counts as showing a state.
export const SHOWING_MARGIN = BETWEEN_MARGIN

// The readings that match a state: the frames that show it. A journey that must never show a
// state asserts that this list is empty. Matching uses the same margin as framesBetween, so
// every reading is either between two states or matches one of them.
export function framesShowing(readings: readonly Signature[], state: Signature): Signature[] {
  return readings.filter((reading) => signatureDistance(reading, state) <= BETWEEN_MARGIN)
}

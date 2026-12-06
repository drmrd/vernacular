import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Page } from '@playwright/test'

import { formatAssetReference, type AssetReference } from '../../core'
import { encodePng } from '../../scripts/pack/png-encoder.mjs'

// Sample textures for the scene specs. A production build ships one texture, the lawn tile, so
// the specs answer the starter pack's manifest request with the shipped manifest plus the three
// textures below, and answer the three asset requests with their bytes. Each content hash is the
// true SHA-256 digest of its bytes. Nothing is added to public/.

const STARTER_PACK_FOLDER = 'vernacular-starter-1.1.1'
const STARTER_PACK_SCOPE = 'pack:vernacular-starter@1.1.1'
const SHIPPED_MANIFEST_PATH = join('public', 'packs', STARTER_PACK_FOLDER, 'manifest.json')

const BYTES_PER_PIXEL = 3
/* eslint-disable no-magic-numbers -- the sample textures' colors are written as byte triples */
const JOINT_PX = 4
const DARK_JOINT: Rgb = [0x2e, 0x2a, 0x28]

type Rgb = readonly [number, number, number]

interface TextureSpec {
  readonly name: string
  readonly image: { readonly width: number; readonly height: number }
  readonly tileSize: { readonly width: number; readonly height: number }
  readonly colorAt: (x: number, y: number) => Rgb
}

// Two courses of brick in running bond, with dark joints: each course is half the tile high and
// its vertical joints sit half a brick from the other course's.
const BRICK: Rgb = [0xa8, 0x55, 0x3c]
const COURSE_SIDE_PX = 128
function courseColor(x: number, y: number): Rgb {
  const courseHeight = COURSE_SIDE_PX / 2
  const row = y % courseHeight
  const course = Math.floor(y / courseHeight)
  const shifted = (x + course * (COURSE_SIDE_PX / 2)) % COURSE_SIDE_PX
  return row < JOINT_PX || shifted < JOINT_PX ? DARK_JOINT : BRICK
}

// Four boards across a 1200 x 600 mm tile, with a dark joint between boards.
const BOARD_LIGHT: Rgb = [0xb4, 0x82, 0x4e]
const BOARD_DARK: Rgb = [0x8e, 0x62, 0x38]
const STRIP_WIDTH_PX = 256
const STRIP_BOARDS = 4
function stripColor(x: number): Rgb {
  const board = Math.floor(x / (STRIP_WIDTH_PX / STRIP_BOARDS))
  const withinBoard = x % (STRIP_WIDTH_PX / STRIP_BOARDS)
  if (withinBoard < JOINT_PX / 2) return DARK_JOINT
  return board % 2 === 0 ? BOARD_LIGHT : BOARD_DARK
}

const LIGHT_TILE: Rgb = [0xd9, 0xd5, 0xca]

/* eslint-enable no-magic-numbers */

const TEXTURE_SPECS = {
  course: {
    name: 'Sample courses',
    image: { width: COURSE_SIDE_PX, height: COURSE_SIDE_PX },
    tileSize: { width: 600, height: 600 },
    colorAt: courseColor,
  },
  strip: {
    name: 'Sample strips',
    image: { width: STRIP_WIDTH_PX, height: COURSE_SIDE_PX },
    tileSize: { width: 1200, height: 600 },
    colorAt: (x: number) => stripColor(x),
  },
  plain: {
    name: 'Sample plain tile',
    image: { width: COURSE_SIDE_PX, height: COURSE_SIDE_PX },
    tileSize: { width: 600, height: 600 },
    colorAt: () => LIGHT_TILE,
  },
} satisfies Record<string, TextureSpec>

export type SampleTextureKey = keyof typeof TEXTURE_SPECS

function pngBytes(spec: TextureSpec): Buffer {
  const { width, height } = spec.image
  const pixels = new Uint8Array(width * height * BYTES_PER_PIXEL)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      pixels.set(spec.colorAt(x, y), (y * width + x) * BYTES_PER_PIXEL)
    }
  }
  return Buffer.from(encodePng({ width, height, pixels }))
}

interface BuiltTexture {
  readonly spec: TextureSpec
  readonly bytes: Buffer
  readonly contentHash: string
}

function build(spec: TextureSpec): BuiltTexture {
  const bytes = pngBytes(spec)
  return { spec, bytes, contentHash: createHash('sha256').update(bytes).digest('hex') }
}

const BUILT: Record<SampleTextureKey, BuiltTexture> = {
  course: build(TEXTURE_SPECS.course),
  strip: build(TEXTURE_SPECS.strip),
  plain: build(TEXTURE_SPECS.plain),
}

/** The reference a harness `paint=tiled-image:` entry names the sample texture by. */
export function sampleTextureReference(key: SampleTextureKey): AssetReference {
  return { scope: STARTER_PACK_SCOPE, contentHash: BUILT[key].contentHash }
}

/** One `<role>:<asset reference>` entry of the `paint=tiled-image:` value, URL-encoded. */
export function sampleTextureEntry(role: string, key: SampleTextureKey): string {
  return `${role}:${encodeURIComponent(formatAssetReference(sampleTextureReference(key)))}`
}

function manifestEntry({ spec, bytes, contentHash }: BuiltTexture): Record<string, unknown> {
  return {
    contentHash,
    byteLength: bytes.length,
    name: spec.name,
    kind: 'texture',
    mediaType: 'image/png',
    license: 'CC-BY-4.0',
    attribution: 'The Vernacular Contributors',
    copyright: 'Copyright 2026 The Vernacular Contributors',
    eras: ['unknown'],
    categories: ['ground-cover'],
    image: spec.image,
    tileSize: spec.tileSize,
    colorSpace: 'srgb',
  }
}

function manifestWithSamples(): Record<string, unknown> {
  const shipped = JSON.parse(readFileSync(SHIPPED_MANIFEST_PATH, 'utf8')) as {
    assets: Record<string, unknown>[]
  }
  return { ...shipped, assets: [...shipped.assets, ...Object.values(BUILT).map(manifestEntry)] }
}

const assetUrl = (contentHash: string): string =>
  `**/packs/${STARTER_PACK_FOLDER}/assets/${contentHash}.png`

/**
 * Answers the starter pack's manifest request with the shipped manifest plus the sample
 * textures, and each sample's asset request with its bytes, except those named in `refuse`,
 * which fail as an unreachable pack would. Run it before `page.goto`.
 */
export async function serveSampleTextures(
  page: Page,
  refuse: readonly SampleTextureKey[] = [],
): Promise<void> {
  await page.route(`**/packs/${STARTER_PACK_FOLDER}/manifest.json`, (route) =>
    route.fulfill({ json: manifestWithSamples() }),
  )
  for (const key of Object.keys(BUILT) as SampleTextureKey[]) {
    const { bytes, contentHash } = BUILT[key]
    await page.route(assetUrl(contentHash), (route) =>
      refuse.includes(key)
        ? route.abort('failed')
        : route.fulfill({ body: bytes, contentType: 'image/png' }),
    )
  }
}

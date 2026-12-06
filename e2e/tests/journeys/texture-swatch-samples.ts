import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Page } from '@playwright/test'

import { encodePng } from '../../../scripts/pack/png-encoder.mjs'

// Sample textures for the swatch journey. A production build ships one texture, the lawn tile
// ("Mown grass"), with no thumbnail. The journey answers the starter pack's manifest request with
// the shipped manifest plus two samples, one that declares a thumbnail and one that does not, and
// answers their asset and thumbnail requests with bytes whose hashes are their true SHA-256
// digests. Nothing is added to public/.

const STARTER_PACK_FOLDER = 'vernacular-starter-1.1.1'
const SHIPPED_MANIFEST_PATH = join('public', 'packs', STARTER_PACK_FOLDER, 'manifest.json')

const BYTES_PER_PIXEL = 3
const SAMPLE_SIDE_PX = 256
// A 1 x 1 pixel lossless image, the smallest thumbnail a browser decodes.
const THUMBNAIL_BYTES = Buffer.from('UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA==', 'base64')

export const DECLARED_NAME = 'Sample tile with thumbnail'
export const UNDECLARED_NAME = 'Sample tile without thumbnail'
export const SHIPPED_NAME = 'Mown grass'

interface Sample {
  readonly name: string
  readonly color: readonly [number, number, number]
  readonly tileSize: { readonly width: number; readonly height: number }
  readonly withThumbnail: boolean
}

/* eslint-disable no-magic-numbers -- the sample colors are written as byte triples */
const BRICK: Sample['color'] = [0xa8, 0x55, 0x3c]
const OAK: Sample['color'] = [0xb4, 0x82, 0x4e]
/* eslint-enable no-magic-numbers */

const SAMPLES: readonly Sample[] = [
  {
    name: DECLARED_NAME,
    color: BRICK,
    tileSize: { width: 600, height: 600 },
    withThumbnail: true,
  },
  {
    name: UNDECLARED_NAME,
    color: OAK,
    tileSize: { width: 1200, height: 600 },
    withThumbnail: false,
  },
]

const sha256 = (bytes: Uint8Array): string => createHash('sha256').update(bytes).digest('hex')

function pngBytes(color: Sample['color']): Buffer {
  const pixels = new Uint8Array(SAMPLE_SIDE_PX * SAMPLE_SIDE_PX * BYTES_PER_PIXEL)
  for (let at = 0; at < pixels.length; at += BYTES_PER_PIXEL) pixels.set(color, at)
  return Buffer.from(encodePng({ width: SAMPLE_SIDE_PX, height: SAMPLE_SIDE_PX, pixels }))
}

interface Built {
  readonly sample: Sample
  readonly bytes: Buffer
  readonly contentHash: string
}

const BUILT: readonly Built[] = SAMPLES.map((sample) => {
  const bytes = pngBytes(sample.color)
  return { sample, bytes, contentHash: sha256(bytes) }
})

function manifestEntry({ sample, bytes, contentHash }: Built): Record<string, unknown> {
  return {
    contentHash,
    byteLength: bytes.length,
    ...(sample.withThumbnail
      ? { thumbnail: { contentHash: sha256(THUMBNAIL_BYTES), byteLength: THUMBNAIL_BYTES.length } }
      : {}),
    name: sample.name,
    kind: 'texture',
    mediaType: 'image/png',
    license: 'CC-BY-4.0',
    attribution: 'The Vernacular Contributors',
    copyright: 'Copyright 2026 The Vernacular Contributors',
    eras: ['unknown'],
    categories: ['ground-cover'],
    image: { width: SAMPLE_SIDE_PX, height: SAMPLE_SIDE_PX },
    tileSize: sample.tileSize,
    colorSpace: 'srgb',
  }
}

function manifestWithSamples(): Record<string, unknown> {
  const shipped = JSON.parse(readFileSync(SHIPPED_MANIFEST_PATH, 'utf8')) as {
    assets: Record<string, unknown>[]
  }
  return { ...shipped, assets: [...shipped.assets, ...BUILT.map(manifestEntry)] }
}

/** Answers the starter pack's requests with the shipped manifest plus the two samples. Run it before `page.goto`. */
export async function serveSwatchSamples(page: Page): Promise<void> {
  await page.route(`**/packs/${STARTER_PACK_FOLDER}/manifest.json`, (route) =>
    route.fulfill({ json: manifestWithSamples() }),
  )
  for (const { sample, bytes, contentHash } of BUILT) {
    await page.route(`**/packs/${STARTER_PACK_FOLDER}/assets/${contentHash}.png`, (route) =>
      route.fulfill({ body: bytes, contentType: 'image/png' }),
    )
    if (!sample.withThumbnail) continue
    await page.route(`**/packs/${STARTER_PACK_FOLDER}/thumbnails/${contentHash}.webp`, (route) =>
      route.fulfill({ body: THUMBNAIL_BYTES, contentType: 'image/webp' }),
    )
  }
}

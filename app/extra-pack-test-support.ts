import { createHash } from 'node:crypto'
import { vi } from 'vitest'
import { servePublicFiles } from './serve-public-files-test-support'

// Test support: a format 2 pack answered from memory, so no pack folder is committed.

const HTTP_OK = 200
const TEXT = new TextEncoder()

function sha256Hex(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex')
}

export const SAMPLE_PACK_ID = 'sample-extra'
export const SAMPLE_PACK_VERSION = '1.0.0'
/** The folder name of the sample pack, as a developer would list it. */
export const SAMPLE_PACK_FOLDER = `${SAMPLE_PACK_ID}-${SAMPLE_PACK_VERSION}`
/** The scope the sample manifest declares, which differs from its folder name. */
export const SAMPLE_PACK_SCOPE = `pack:${SAMPLE_PACK_ID}@${SAMPLE_PACK_VERSION}` as const

export const SAMPLE_MODEL_BYTES = new Uint8Array(TEXT.encode('sample model bytes'))
export const SAMPLE_THUMBNAIL_BYTES = new Uint8Array(TEXT.encode('sample thumbnail bytes'))
export const SAMPLE_TEXTURE_BYTES = new Uint8Array(TEXT.encode('sample texture bytes'))
export const SAMPLE_MODEL_HASH = sha256Hex(SAMPLE_MODEL_BYTES)
export const SAMPLE_THUMBNAIL_HASH = sha256Hex(SAMPLE_THUMBNAIL_BYTES)
export const SAMPLE_TEXTURE_HASH = sha256Hex(SAMPLE_TEXTURE_BYTES)

export const SAMPLE_MODEL_DIMENSIONS = { width: 800, depth: 400, height: 900 }
export const SAMPLE_TEXTURE_TILE_SIZE = { width: 600, height: 600 }

const SAMPLE_IMAGE_SIZE = { width: 256, height: 256 }
const COMMON_FIELDS = {
  license: 'CC0-1.0',
  attribution: 'Sample author',
  eras: ['unknown'],
  categories: ['FFE.seating'],
}

export interface SampleExtraPackOptions {
  /** A content hash that the sample pack also declares for a model of its own bytes. */
  repeatsHash?: string
}

function modelAsset(contentHash: string, bytes: Uint8Array, name: string) {
  return {
    ...COMMON_FIELDS,
    contentHash,
    byteLength: bytes.length,
    thumbnail: { contentHash: SAMPLE_THUMBNAIL_HASH, byteLength: SAMPLE_THUMBNAIL_BYTES.length },
    name,
    kind: 'furniture',
    mediaType: 'model/gltf-binary',
    dimensions: SAMPLE_MODEL_DIMENSIONS,
  }
}

function sampleManifest(options: SampleExtraPackOptions) {
  const repeated =
    options.repeatsHash === undefined
      ? []
      : [modelAsset(options.repeatsHash, SAMPLE_MODEL_BYTES, 'Repeated hash model')]
  return {
    ...COMMON_FIELDS,
    packId: SAMPLE_PACK_ID,
    version: SAMPLE_PACK_VERSION,
    formatVersion: 2,
    assets: [
      modelAsset(SAMPLE_MODEL_HASH, SAMPLE_MODEL_BYTES, 'Sample sideboard'),
      ...repeated,
      {
        ...COMMON_FIELDS,
        contentHash: SAMPLE_TEXTURE_HASH,
        byteLength: SAMPLE_TEXTURE_BYTES.length,
        name: 'Sample paving',
        kind: 'texture',
        mediaType: 'image/png',
        image: SAMPLE_IMAGE_SIZE,
        tileSize: SAMPLE_TEXTURE_TILE_SIZE,
        colorSpace: 'srgb',
        categories: ['ground-cover'],
      },
    ],
  }
}

/**
 * A spy for `fetch` that answers the folder `/packs/<folderName>` with a valid format 2 pack
 * (one model with a thumbnail, one texture) and every other request from the public files.
 */
export function serveSampleExtraPack(folderName: string, options: SampleExtraPackOptions = {}) {
  const base = `/packs/${folderName}`
  const answers = new Map<string, BodyInit>([
    [`${base}/manifest.json`, JSON.stringify(sampleManifest(options))],
    [`${base}/assets/${SAMPLE_MODEL_HASH}.glb`, SAMPLE_MODEL_BYTES],
    [`${base}/assets/${SAMPLE_TEXTURE_HASH}.png`, SAMPLE_TEXTURE_BYTES],
    [`${base}/thumbnails/${SAMPLE_MODEL_HASH}.webp`, SAMPLE_THUMBNAIL_BYTES],
  ])
  if (options.repeatsHash !== undefined) {
    answers.set(`${base}/assets/${options.repeatsHash}.glb`, SAMPLE_MODEL_BYTES)
  }
  const publicFiles = servePublicFiles()
  return vi.fn(async (input: RequestInfo | URL): Promise<Response> => {
    const answer = answers.get(String(input))
    if (answer === undefined) return publicFiles(input)
    return new Response(answer, { status: HTTP_OK })
  })
}

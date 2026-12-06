import { assetFileName } from '../../core'
import type { PackReader } from './pack-source'

async function fetchBytes(fetchFn: typeof fetch, url: string): Promise<Uint8Array | undefined> {
  const response = await fetchFn(url)
  if (!response.ok) {
    return undefined
  }
  return new Uint8Array(await response.arrayBuffer())
}

/**
 * Builds a PackReader, located at `baseUrl`, that reads a pack served as static files under it
 * (manifest.json, assets/<hash><media type extension>, thumbnails/<hash>.webp) through an
 * injected fetch. A non-ok asset/thumbnail response reads as undefined; a non-ok or non-JSON
 * (unparseable) manifest reads as an empty object so PackSource treats it as an invalid (empty) pack.
 */
export function createFetchPackReader(baseUrl: string, fetchFn: typeof fetch): PackReader {
  return {
    location: baseUrl,
    async manifest() {
      const response = await fetchFn(`${baseUrl}/manifest.json`)
      if (!response.ok) {
        return {}
      }
      return (response.json() as Promise<unknown>).catch((error: unknown) => {
        if (error instanceof SyntaxError) {
          return {}
        }
        throw error
      })
    },
    readAsset(contentHash, mediaType) {
      return fetchBytes(fetchFn, `${baseUrl}/assets/${assetFileName(contentHash, mediaType)}`)
    },
    readThumbnail(contentHash) {
      return fetchBytes(fetchFn, `${baseUrl}/thumbnails/${contentHash}.webp`)
    },
  }
}

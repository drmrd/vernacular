import { contentHashesIn } from '../assets/content-hashes-in'
import { parseDocumentJson } from './codec/document-json'
import { asRecord } from './codec/json-values'

/** The members of an underlay source that can hold an asset reference, whatever its kind says. */
const UNDERLAY_SOURCE_REFERENCES = ['image', 'document', 'scene'] as const

/** The stored document as a plain object, or undefined for bytes that are no JSON object. */
function readStoredRoot(bytes: Uint8Array): Record<string, unknown> | undefined {
  try {
    return asRecord(parseDocumentJson(bytes))
  } catch {
    return undefined
  }
}

function readName(root: Record<string, unknown> | undefined): string | undefined {
  const name = asRecord(root?.meta)?.name
  return typeof name === 'string' ? name : undefined
}

/** The items of a stored list, or none when the value is no array. */
function listItems(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}

function readContentHash(reference: unknown): string | undefined {
  const hash = asRecord(reference)?.contentHash
  return typeof hash === 'string' ? hash : undefined
}

function collectFloorHashes(floor: unknown): (string | undefined)[] {
  const record = asRecord(floor)
  const furnitureHashes = listItems(record?.furniture).map((item) =>
    readContentHash(asRecord(item)?.assetRef),
  )
  const underlayHashes = listItems(record?.underlays).flatMap((underlay) => {
    const source = asRecord(asRecord(underlay)?.source)
    return UNDERLAY_SOURCE_REFERENCES.map((member) => readContentHash(source?.[member]))
  })
  return [...furnitureHashes, ...underlayHashes]
}

/** Reads the texture of every paint entry and ignores its kind, as the underlay reader does. */
function collectFinishHashes(paint: unknown): (string | undefined)[] {
  return Object.values(asRecord(paint) ?? {}).map((treatment) =>
    readContentHash(asRecord(treatment)?.texture),
  )
}

/**
 * Every distinct content hash of the furniture, underlays, and finish textures, ordered by UTF-16
 * code unit. Names the same places as `collectReferencedAssets` in
 * `storage/project-files/referenced-assets.ts`, so a new place goes in both. One difference is
 * deliberate: this unchecked reader takes the texture of a finish whatever its kind says, as it
 * takes underlay members whatever their kind, while that function keeps only `tiled-image` finishes.
 */
function readAssetHashes(root: Record<string, unknown> | undefined): string[] {
  const hashes = [
    ...listItems(root?.floors).flatMap(collectFloorHashes),
    ...collectFinishHashes(root?.paint),
  ].filter((hash): hash is string => hash !== undefined)
  return [...new Set(hashes)].sort()
}

/**
 * The display name of a stored document, read without a migration or a schema check, so a project
 * at a newer version or with an unknown field still has a name. Never throws: bytes that are not a
 * JSON object with an object `meta` holding a string `name` give undefined.
 */
export function bestEffortProjectName(bytes: Uint8Array): string | undefined {
  return readName(readStoredRoot(bytes))
}

/**
 * The name and the asset content hashes of a stored document, read as stored with no migration, no
 * schema check, and no version check. Never throws: a part with another shape is skipped and the
 * rest is kept. `name` is absent unless it is a string; the hashes are distinct and sorted by code
 * unit, and may be incomplete for an old or damaged document.
 */
export function readStoredFacts(bytes: Uint8Array): { name?: string; assetHashes: string[] } {
  const root = readStoredRoot(bytes)
  const name = readName(root)
  const assetHashes = readAssetHashes(root)
  return name === undefined ? { assetHashes } : { name, assetHashes }
}

/**
 * Every content hash that a stored document names, wherever it stands, so a document at an older or
 * a newer schema version gives its hashes too. Undefined when the bytes are not a JSON object.
 */
export function storedContentHashes(bytes: Uint8Array): ReadonlySet<string> | undefined {
  const root = readStoredRoot(bytes)
  return root === undefined ? undefined : contentHashesIn(root)
}

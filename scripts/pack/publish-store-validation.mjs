import { isAllowedLicenseMove } from '../../core/assets/license-moves.ts'
import { namedFiles } from '../../core/assets/pack-manifest-shape.ts'
import { builtinPeriods } from '../../core/registries/periods.ts'

/** @typedef {import('../../core/assets/catalog.ts').CatalogPackEntry} CatalogPackEntry */
/** @typedef {import('../../core/assets/pack-manifest-shape.ts').ReadablePackManifest} ReadablePackManifest */

const RESERVED_COMPONENT = /^(con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(?:\.|$)/iu
// Some file systems ignore default-ignorable characters, so a name can map onto a listed folder.
const UNSAFE_COMPONENT = /[<>:"/\\|?*\p{Cc}\p{Cs}\p{Default_Ignorable_Code_Point}]|[. ]$/u
const MAX_COMPONENT_BYTES = 255
// The released vernacular-starter 1.0.0 manifest predates the period ids. Stores address
// manifests by hash, so its bytes cannot be corrected and must stay publishable.
// Released starter 1.1.0 is deliberately not exempt: publication already refuses it for
// lacking byteLength.
const RELEASED_MANIFEST_WITH_UNKNOWN_ERAS =
  '36275a9822b56a305e4fe4127b751ca382328ff29f4290edb00be28fc2af4b37'

/** @param {{ manifest: ReadablePackManifest, digest: string }} incoming */
export function checkEraPeriodIds({ manifest, digest }) {
  if (digest === RELEASED_MANIFEST_WITH_UNKNOWN_ERAS) return
  for (const { eras } of [manifest, ...manifest.assets]) {
    for (const era of eras) {
      if (!Object.hasOwn(builtinPeriods.entries, era)) {
        throw new Error(`era ${JSON.stringify(era)} is not a period id`)
      }
    }
  }
}

/** @param {{packId: string, version: string}} scope */
function textDirectoryKey({ packId, version }) {
  const directory = `${packId}-${version}`
  if (
    UNSAFE_COMPONENT.test(directory) ||
    RESERVED_COMPONENT.test(directory) ||
    Buffer.byteLength(directory) > MAX_COMPONENT_BYTES
  ) {
    throw new Error(`packId ${JSON.stringify(packId)} cannot name a portable pack directory`)
  }
  // Case-insensitive filesystems can fold a character to several, such as ß to ss.
  // The dotless i stays distinct in the default Unicode case fold.
  return directory
    .normalize('NFD')
    .replace(/[^\u0131]/gu, (character) => character.toLowerCase().toUpperCase().toLowerCase())
    .normalize('NFD')
}

/** @param {CatalogPackEntry[]} packs @param {{ manifest: ReadablePackManifest, digest: string }} incoming */
export function publishedEntry(packs, { manifest, digest }) {
  const directory = textDirectoryKey(manifest)
  let published
  let hasDuplicate = false
  for (const entry of packs) {
    if (textDirectoryKey(entry) !== directory) continue
    const scope = `${entry.packId}-${entry.version}`
    if (entry.packId !== manifest.packId || entry.version !== manifest.version) {
      throw new Error(
        `${scope}: pack text directory collides with ${manifest.packId}-${manifest.version}`,
      )
    }
    if (entry.manifest.sha256 !== digest)
      throw new Error(`${scope}: a different manifest is already published`)
    hasDuplicate ||= published !== undefined
    published = entry
  }
  if (hasDuplicate) {
    throw new Error(
      `${manifest.packId}-${manifest.version}: duplicate catalog entries for pack scope`,
    )
  }
  return published
}

/**
 * @param {CatalogPackEntry} entry
 * @param {{ manifest: ReadablePackManifest, digest: string, bytes: Uint8Array }} incoming
 * @param {string} path
 */
export function checkManifestEntry(entry, { manifest, digest, bytes }, path) {
  if (
    digest !== entry.manifest.sha256 ||
    bytes.byteLength !== entry.manifest.byteLength ||
    manifest.packId !== entry.packId ||
    manifest.version !== entry.version ||
    manifest.formatVersion !== entry.formatVersion ||
    manifest.assets.length !== entry.itemCount
  ) {
    throw new Error(
      `${path}: manifest does not match catalog entry ${entry.packId}-${entry.version}`,
    )
  }
}

/** @param {ReadablePackManifest} manifest */
function* licensedFiles(manifest) {
  for (const asset of manifest.assets) {
    for (const { contentHash } of namedFiles(asset)) {
      yield { contentHash, name: asset.name, license: asset.license }
    }
  }
}

/** @param {ReadablePackManifest} manifest */
function checkSharedFileLicenses(manifest) {
  /** @type {Map<string, string>} */
  const licenses = new Map()
  for (const { contentHash, name, license } of licensedFiles(manifest)) {
    const first = licenses.get(contentHash) ?? license
    if (license !== first) {
      throw new Error(`${name}: one file cannot have both license ${first} and ${license}`)
    }
    licenses.set(contentHash, first)
  }
}

/**
 * @param {AsyncIterable<ReadablePackManifest>} history
 * @param {ReadablePackManifest} manifest
 */
export async function checkPublishedLicenses(history, manifest) {
  checkSharedFileLicenses(manifest)
  /** @type {Map<string, Set<string>>} */
  const licenses = new Map()
  for await (const published of history) {
    for (const { contentHash, license } of licensedFiles(published)) {
      const previous = licenses.get(contentHash) ?? new Set()
      licenses.set(contentHash, previous.add(license))
    }
  }
  for (const { contentHash, name, license } of licensedFiles(manifest)) {
    for (const previous of licenses.get(contentHash) ?? []) {
      if (!isAllowedLicenseMove(previous, license)) {
        throw new Error(`${name}: license cannot move from ${previous} to ${license}`)
      }
    }
  }
}

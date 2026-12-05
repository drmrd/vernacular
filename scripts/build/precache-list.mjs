import { createHash } from 'node:crypto'

const SHELL_DOCUMENT_PATH = 'index.html'
const SHELL_DOCUMENT_URL = '/'
const SHELL_ASSETS_PREFIX = 'assets/'
const ROOT_FILE_PATHS = new Set([
  'favicon.svg',
  'favicon.ico',
  'apple-touch-icon.png',
  'icon-192.png',
  'icon-512.png',
  'manifest.webmanifest',
])
const PACK_FOLDER_SOURCE = String.raw`[^/]+-\d+\.\d+\.\d+`
const PACK_FILE_PATTERN = new RegExp(
  `^packs/(${PACK_FOLDER_SOURCE})/(manifest\\.json|thumbnails/[^/]+|assets/[^/]+)$`,
)
const PACK_ASSETS_SEGMENT = 'assets'
const PACK_ASSETS_SEGMENT_INDEX = 2
const BUILD_HASH_LENGTH = 16

/**
 * @param {readonly string[]} distPaths every file of dist/, relative with forward slashes
 * @returns {{ path: string, url: string }[]} the files to keep, sorted by url
 */
export function precacheAddresses(distPaths) {
  if (!distPaths.includes(SHELL_DOCUMENT_PATH)) throw new Error('dist has no index.html')
  const packFolders = distPaths.map(packFolderOf).filter((folder) => folder !== undefined)
  const newestFolders = newestPackFolders(new Set(packFolders))
  return distPaths
    .filter((distPath) => isShellFile(distPath) || isKeptPackFile(distPath, newestFolders))
    .map((distPath) => ({ path: distPath, url: urlFor(distPath) }))
    .sort(compareUrls)
}

/**
 * @typedef {{ url: string, sha256: string }} PrecacheEntry
 * @typedef {{ buildHash: string, entries: PrecacheEntry[] }} PrecacheManifest
 */

/**
 * @param {readonly { url: string, bytes: Uint8Array }[]} files the listed files with their contents
 * @returns {PrecacheManifest} the manifest
 */
export function precacheManifest(files) {
  const entries = files
    .map((file) => ({ url: file.url, sha256: sha256Of(file.bytes) }))
    .sort(compareUrls)
  return { buildHash: buildHashOf(entries), entries }
}

function isShellFile(distPath) {
  return (
    distPath === SHELL_DOCUMENT_PATH ||
    distPath.startsWith(SHELL_ASSETS_PREFIX) ||
    ROOT_FILE_PATHS.has(distPath)
  )
}

function isKeptPackFile(distPath, newestFolders) {
  const folder = packFolderOf(distPath)
  if (folder === undefined) return false
  return !isPackAssetPath(distPath) || newestFolders.has(folder)
}

function packFolderOf(distPath) {
  return PACK_FILE_PATTERN.exec(distPath)?.[1]
}

function isPackAssetPath(packFilePath) {
  return packFilePath.split('/')[PACK_ASSETS_SEGMENT_INDEX] === PACK_ASSETS_SEGMENT
}

function newestPackFolders(folders) {
  const newestByName = new Map()
  for (const folder of folders) {
    const parsed = parsePackFolder(folder)
    const current = newestByName.get(parsed.name)
    if (current === undefined || isNewerVersion(parsed.version, current.version)) {
      newestByName.set(parsed.name, { folder, version: parsed.version })
    }
  }
  return new Set([...newestByName.values()].map((newest) => newest.folder))
}

function parsePackFolder(folder) {
  const versionStart = folder.lastIndexOf('-') + 1
  return {
    name: folder.slice(0, versionStart - 1),
    version: folder.slice(versionStart).split('.').map(Number),
  }
}

function isNewerVersion(candidate, current) {
  const firstDifference = candidate.findIndex((part, index) => part !== current[index])
  if (firstDifference === -1) return false
  return candidate[firstDifference] > current[firstDifference]
}

function urlFor(distPath) {
  return distPath === SHELL_DOCUMENT_PATH ? SHELL_DOCUMENT_URL : `/${distPath}`
}

function compareUrls(left, right) {
  if (left.url < right.url) return -1
  return left.url > right.url ? 1 : 0
}

function buildHashOf(entries) {
  const lines = entries.map((entry) => `${entry.url} ${entry.sha256}`)
  return sha256Of(lines.join('\n')).slice(0, BUILD_HASH_LENGTH)
}

function sha256Of(data) {
  return createHash('sha256').update(data).digest('hex')
}

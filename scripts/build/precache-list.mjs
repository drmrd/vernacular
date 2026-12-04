// Decides which files of the built dist/ folder the service worker keeps for offline use.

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
const PACK_FOLDER_PATTERN = /^(.+)-(\d+)\.(\d+)\.(\d+)$/
const PACK_FILE_PATTERN =
  /^packs\/([^/]+-\d+\.\d+\.\d+)\/(manifest\.json|thumbnails\/[^/]+|assets\/[^/]+)$/
const PACK_ASSETS_PREFIX = 'assets/'

function parsePackFolder(folder) {
  const match = PACK_FOLDER_PATTERN.exec(folder)
  return { name: match[1], version: [match[2], match[3], match[4]].map(Number) }
}

function isNewerVersion(candidate, current) {
  const firstDifference = candidate.findIndex((part, index) => part !== current[index])
  return candidate[firstDifference] > current[firstDifference]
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

function packFileMatch(distPath) {
  const match = PACK_FILE_PATTERN.exec(distPath)
  return match === null ? null : { folder: match[1], rest: match[2] }
}

function isListed(distPath, newestFolders) {
  if (distPath === SHELL_DOCUMENT_PATH) return true
  if (distPath.startsWith(SHELL_ASSETS_PREFIX)) return true
  if (ROOT_FILE_PATHS.has(distPath)) return true
  const packFile = packFileMatch(distPath)
  if (packFile === null) return false
  if (!packFile.rest.startsWith(PACK_ASSETS_PREFIX)) return true
  return newestFolders.has(packFile.folder)
}

function urlFor(distPath) {
  return distPath === SHELL_DOCUMENT_PATH ? SHELL_DOCUMENT_URL : `/${distPath}`
}

function compareUrls(left, right) {
  if (left.url < right.url) return -1
  return left.url > right.url ? 1 : 0
}

/**
 * @param {readonly string[]} distPaths every file of dist/, relative with forward slashes
 * @returns {{ path: string, url: string }[]} the files to keep, sorted by url
 */
export function precacheAddresses(distPaths) {
  if (!distPaths.includes(SHELL_DOCUMENT_PATH)) throw new Error('dist has no index.html')
  const packFolders = distPaths.map((distPath) => packFileMatch(distPath)?.folder)
  const newestFolders = newestPackFolders(new Set(packFolders.filter(Boolean)))
  return distPaths
    .filter((distPath) => isListed(distPath, newestFolders))
    .map((distPath) => ({ path: distPath, url: urlFor(distPath) }))
    .sort(compareUrls)
}

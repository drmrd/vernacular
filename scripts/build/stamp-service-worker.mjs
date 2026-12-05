import { readdir, readFile, writeFile } from 'node:fs/promises'
import { join, relative, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import { precacheAddresses, precacheManifest } from './precache-list.mjs'

const WORKER_FILE_NAME = 'service-worker.js'
const USAGE = 'usage: stamp-service-worker.mjs <build folder>'
const PLACEHOLDER = '__VERNACULAR_PRECACHE_MANIFEST__'
const QUOTED_PLACEHOLDER = new RegExp(`(['"\`])${PLACEHOLDER}\\1`, 'g')
const MODULE_IMPORT = /\bimport\s*(?:\(|['"`{*]|\s[\w$]+\s*(?:,|\bfrom\b))/
const IMPORT_SCRIPTS_CALL = /\bimportScripts\s*\(/

/**
 * @param {string} source the built worker script
 * @param {import('./precache-list.mjs').PrecacheManifest} manifest
 * @returns {string} the script with the placeholder replaced by the list as a string literal
 */
export function stampWorkerSource(source, manifest) {
  if (MODULE_IMPORT.test(source) || IMPORT_SCRIPTS_CALL.test(source)) {
    throw new Error('the service worker must be one file with no imports')
  }
  const occurrences = source.match(QUOTED_PLACEHOLDER)?.length ?? 0
  if (occurrences !== 1) {
    throw new Error(`expected the precache placeholder once, found ${occurrences}`)
  }
  const literal = JSON.stringify(JSON.stringify(manifest))
  return source.replace(QUOTED_PLACEHOLDER, () => literal)
}

/**
 * @param {string} distDir the build folder
 * @returns {Promise<import('./precache-list.mjs').PrecacheManifest>} the list written into the worker
 */
export async function stampDist(distDir) {
  const workerPath = join(distDir, WORKER_FILE_NAME)
  const workerSource = await readWorkerSource(workerPath, distDir)
  const addresses = precacheAddresses(await listFiles(distDir))
  const files = await Promise.all(
    addresses.map(async (address) => ({
      url: address.url,
      bytes: await readFile(join(distDir, address.path)),
    })),
  )
  const manifest = precacheManifest(files)
  const stamped = stampWorkerSource(workerSource, manifest)
  await writeFile(workerPath, stamped)
  return manifest
}

async function readWorkerSource(workerPath, distDir) {
  try {
    return await readFile(workerPath, 'utf8')
  } catch (error) {
    if (error?.code === 'ENOENT') {
      throw new Error(`${distDir} has no ${WORKER_FILE_NAME}; run the build first`, {
        cause: error,
      })
    }
    throw error
  }
}

async function listFiles(distDir) {
  const entries = await readdir(distDir, { recursive: true, withFileTypes: true })
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => relative(distDir, join(entry.parentPath, entry.name)).split(sep).join('/'))
}

const startedDirectly =
  process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href

if (startedDirectly) {
  const buildFolder = process.argv[2]
  if (buildFolder === undefined) {
    console.error(USAGE)
    process.exitCode = 1
  } else {
    try {
      const manifest = await stampDist(buildFolder)
      console.log(
        `stamped service worker: build ${manifest.buildHash}, ${manifest.entries.length} entries`,
      )
    } catch (error) {
      console.error(error instanceof Error ? error.message : String(error))
      process.exitCode = 1
    }
  }
}

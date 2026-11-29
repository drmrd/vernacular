import { rmSync } from 'node:fs'
import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises'
import { constants } from 'node:os'
import { dirname, join } from 'node:path'
import { CATALOG_FILE } from '../../core/assets/store-paths.ts'

/** @type {readonly NodeJS.Signals[]} */
const INTERRUPT_SIGNALS = ['SIGINT', 'SIGTERM']
const SIGNAL_EXIT_CODE_BASE = 128

/** @param {string} path */
async function readStoredFile(path) {
  try {
    return await readFile(path)
  } catch (cause) {
    if (cause.code === 'ENOENT') return undefined
    throw cause
  }
}

/** @param {string} storeDir @param {string} lockDir */
async function lockStore(storeDir, lockDir) {
  await mkdir(storeDir, { recursive: true })
  try {
    await mkdir(lockDir)
  } catch (cause) {
    if (cause.code !== 'EEXIST') throw cause
    throw new Error(
      `Store busy at ${lockDir}. Retry when the publish finishes. If it was interrupted, verify no publisher is running before removing the lock directory.`,
      { cause },
    )
  }
}

/**
 * Call this only after this run acquired the lock.
 *
 * @param {string} lockDir
 * @returns {() => void} releases the lock
 */
function releaseOnInterrupt(lockDir) {
  function release() {
    rmSync(lockDir, { recursive: true, force: true })
    for (const signal of INTERRUPT_SIGNALS) process.removeListener(signal, interrupt)
  }
  /** @param {NodeJS.Signals} signal */
  function interrupt(signal) {
    release()
    process.exit(SIGNAL_EXIT_CODE_BASE + constants.signals[signal])
  }
  for (const signal of INTERRUPT_SIGNALS) process.on(signal, interrupt)
  return release
}

/**
 * @param {string} storeDir
 * @param {(io: import('./publish-store.mjs').PublishFiles) => Promise<void>} publish
 */
export async function withStoreWriter(storeDir, publish) {
  const lockDir = join(storeDir, '.publish-lock')
  const temporaryFile = join(lockDir, 'pending')
  const catalog = join(storeDir, CATALOG_FILE)
  const created = []
  await lockStore(storeDir, lockDir)
  const release = releaseOnInterrupt(lockDir)
  try {
    await publish({
      readFile: readStoredFile,
      async writeFile(path, bytes) {
        await mkdir(dirname(path), { recursive: true })
        await writeFile(temporaryFile, bytes, { flag: 'wx' })
        // The store lock covers the publisher's check for existing immutable files.
        await rename(temporaryFile, path)
        if (path !== catalog) created.push(path)
      },
    })
  } catch (cause) {
    for (const path of created) await unlink(path)
    throw cause
  } finally {
    release()
  }
}

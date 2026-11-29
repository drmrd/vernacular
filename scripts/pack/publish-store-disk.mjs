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
    // Without a listener, a signal takes its default action and can leave the lock.
    try {
      rmSync(lockDir, { recursive: true, force: true })
    } finally {
      for (const signal of INTERRUPT_SIGNALS) process.removeListener(signal, interrupt)
    }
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
 * @param {unknown} publishError
 * @param {unknown[]} rollbackErrors
 * @param {string} message
 * @returns {boolean} false if the value cannot take both annotations; its message is then unchanged
 */
function annotate(publishError, rollbackErrors, message) {
  if (!(publishError instanceof Error)) return false
  const originalMessage = publishError.message
  if (!Reflect.set(publishError, 'message', message)) return false
  const attached = Reflect.set(publishError, 'rollbackErrors', rollbackErrors)
  if (!attached) Reflect.set(publishError, 'message', originalMessage)
  return attached
}

/**
 * Tries every removal. Failures join the publish error so that they do not replace it.
 *
 * @param {unknown} publishError
 * @param {[path: string, remove: () => unknown][]} removals
 * @returns {Promise<unknown>} the value to throw
 */
async function rollBack(publishError, removals) {
  const rollbackErrors = []
  const leftBehind = []
  for (const [path, remove] of removals) {
    try {
      await remove()
    } catch (failure) {
      rollbackErrors.push(failure)
      leftBehind.push(path)
    }
  }
  if (rollbackErrors.length === 0) return publishError
  const reason = publishError instanceof Error ? publishError.message : String(publishError)
  const message = `${reason.replace(/\.$/, '')}. Left behind: ${leftBehind.join(', ')}`
  if (annotate(publishError, rollbackErrors, message)) return publishError
  return new AggregateError([publishError, ...rollbackErrors], message, { cause: publishError })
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
    throw await rollBack(cause, [
      ...created.map((path) => [path, () => unlink(path)]),
      [lockDir, release],
    ])
  }
  release()
}

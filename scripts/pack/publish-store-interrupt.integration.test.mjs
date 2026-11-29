// @vitest-environment node
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { existsSync } from 'node:fs'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath, URL } from 'node:url'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { withStoreWriter } from './publish-store-disk.mjs'
import { publishPackToDisk } from './publish-store.mjs'

const SIGNALS = ['SIGINT', 'SIGTERM']
const PACK_DIR = fileURLToPath(
  new URL('../../tests/fixtures/packs/example-furniture-1.0.0', import.meta.url),
)
const DISK_MODULE = new URL('./publish-store-disk.mjs', import.meta.url).href
const LOCKED = 'locked'
const CHILD_TIMEOUT_MS = 15_000
const TEST_TIMEOUT_MS = 30_000
// The open stdin pipe keeps the child alive inside its publish until a signal arrives.
const STALLED_PUBLISHER = `
import { withStoreWriter } from ${JSON.stringify(DISK_MODULE)}
await withStoreWriter(process.argv[1], () => new Promise(() => {
  process.stdin.resume()
  process.stdout.write('${LOCKED}')
}))
`

let storeDir
let lockDir

beforeEach(async () => {
  storeDir = await mkdtemp(join(tmpdir(), 'vernacular-publish-interrupt-'))
  lockDir = join(storeDir, '.publish-lock')
})

afterEach(async () => {
  vi.restoreAllMocks()
  await rm(storeDir, { recursive: true, force: true })
})

/** Delivers the signal to a child process that holds the store lock, and waits for its exit. */
async function interruptChild(signal) {
  const args = ['--input-type=module', '--eval', STALLED_PUBLISHER, storeDir]
  const child = spawn(process.execPath, args, {
    env: { ...process.env, NODE_OPTIONS: '' },
    stdio: ['pipe', 'pipe', 'inherit'],
    timeout: CHILD_TIMEOUT_MS,
    killSignal: 'SIGKILL',
  })
  const exited = once(child, 'exit')
  const [output] = await once(child.stdout, 'data')
  expect(String(output)).toBe(LOCKED)
  expect(existsSync(lockDir), 'lock held during the publish').toBe(true)
  child.kill(signal)
  const [code, endSignal] = await exited
  return { code, endSignal }
}

/**
 * Emits the signal in this process, with the exit calls stubbed, and reports whether
 * the lock still existed at the moment the publisher tried to end the process.
 */
async function lockHeldAtExit(signal) {
  const otherListeners = process.rawListeners(signal)
  process.removeAllListeners(signal)
  let end
  const ending = new Promise((resolve) => {
    end = () => resolve(existsSync(lockDir))
  })
  vi.spyOn(process, 'exit').mockImplementation(() => end())
  vi.spyOn(process, 'kill').mockImplementation(() => {
    end()
    return true
  })
  let lockHeld
  try {
    await withStoreWriter(storeDir, async () => {
      if (!process.emit(signal, signal)) throw new Error(`no ${signal} handler during publish`)
      lockHeld = await ending
    })
  } finally {
    process.removeAllListeners(signal)
    for (const listener of otherListeners) process.on(signal, listener)
  }
  return lockHeld
}

describe.each(SIGNALS)('a disk publish interrupted by %s', (signal) => {
  it(
    'releases the store lock before the process exits, so a retry succeeds',
    async () => {
      const { code, endSignal } = await interruptChild(signal)

      expect(endSignal, 'the child ended without being forced').not.toBe('SIGKILL')
      expect(code, 'an interrupted publish does not report success').not.toBe(0)
      expect(existsSync(lockDir), 'lock left behind').toBe(false)
      await publishPackToDisk({ packDir: PACK_DIR, storeDir })
      expect(existsSync(join(storeDir, 'catalog.json'))).toBe(true)
    },
    TEST_TIMEOUT_MS,
  )

  it('has removed the lock when it asks the process to end', async () => {
    await expect(lockHeldAtExit(signal)).resolves.toBe(false)
  })
})

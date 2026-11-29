// @vitest-environment node
import { rmSync } from 'node:fs'
import { mkdtemp, readdir, rm, unlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { withStoreWriter } from './publish-store-disk.mjs'

vi.mock('node:fs', async (importOriginal) => {
  const real = await importOriginal()
  return { ...real, rmSync: vi.fn(real.rmSync) }
})
vi.mock('node:fs/promises', async (importOriginal) => {
  const real = await importOriginal()
  return { ...real, unlink: vi.fn(real.unlink), writeFile: vi.fn(real.writeFile) }
})

const realFs = await vi.importActual('node:fs')
const realPromises = await vi.importActual('node:fs/promises')
const CREATED_NAMES = ['first', 'second', 'third']
const SIGNALS = ['SIGINT', 'SIGTERM']
const BYTES = new Uint8Array([1])
const DOOMED_BYTES = new Uint8Array([0])

let storeDir

beforeEach(async () => {
  storeDir = await mkdtemp(join(tmpdir(), 'vernacular-publish-rollback-failures-'))
})

afterEach(async () => {
  vi.mocked(rmSync).mockImplementation(realFs.rmSync)
  vi.mocked(unlink).mockImplementation(realPromises.unlink)
  vi.mocked(writeFile).mockImplementation(realPromises.writeFile)
  await rm(storeDir, { recursive: true, force: true })
})

function systemError(code) {
  return Object.assign(new Error(`${code}: injected failure`), { code })
}

function failDoomedWrite(failure) {
  vi.mocked(writeFile).mockImplementation(async (path, ...rest) => {
    if (rest[0] === DOOMED_BYTES) throw failure
    return realPromises.writeFile(path, ...rest)
  })
}

/** Fails the first created file that rollback tries to remove, whatever the order. */
function failFirstRemoval(createdPaths, failure) {
  const stuck = []
  vi.mocked(unlink).mockImplementation(async (path) => {
    if (stuck.length === 0 && createdPaths.includes(path)) stuck.push(path)
    if (stuck.includes(path)) throw failure
    return realPromises.unlink(path)
  })
  return stuck
}

function publishThenFail(createdPaths) {
  return withStoreWriter(storeDir, async (io) => {
    for (const path of createdPaths) await io.writeFile(path, BYTES)
    await io.writeFile(join(storeDir, 'doomed'), DOOMED_BYTES)
  }).catch((error) => error)
}

it('removes every other new file and throws the original error when one removal fails', async () => {
  const createdPaths = CREATED_NAMES.map((name) => join(storeDir, name))
  const writeError = systemError('EIO')
  const removalError = systemError('EACCES')
  failDoomedWrite(writeError)
  const stuck = failFirstRemoval(createdPaths, removalError)

  const thrown = await publishThenFail(createdPaths)

  expect(thrown).toBe(writeError)
  expect(thrown.rollbackErrors).toHaveLength(1)
  expect(thrown.rollbackErrors[0]).toBe(removalError)
  expect(stuck).toHaveLength(1)
  const remaining = (await readdir(storeDir)).filter((name) => CREATED_NAMES.includes(name))
  expect(remaining.map((name) => join(storeDir, name))).toEqual(stuck)
})

it('throws the original error when removing the lock after a failed publish also fails', async () => {
  const writeError = systemError('EIO')
  const lockError = systemError('EACCES')
  failDoomedWrite(writeError)
  vi.mocked(rmSync).mockImplementation(() => {
    throw lockError
  })

  const thrown = await publishThenFail([])

  expect(thrown).toBe(writeError)
  expect(thrown.rollbackErrors).toHaveLength(1)
  expect(thrown.rollbackErrors[0]).toBe(lockError)
})

it.each([
  ['a frozen error', Object.freeze(systemError('EIO'))],
  ['a primitive string', 'injected failure'],
  ['a DOMException', new DOMException('injected failure', 'AbortError')],
])(
  'wraps %s in an AggregateError naming the left-behind path when rollback fails',
  async (_kind, original) => {
    const createdPaths = CREATED_NAMES.map((name) => join(storeDir, name))
    const removalError = systemError('EACCES')
    failDoomedWrite(original)
    const stuck = failFirstRemoval(createdPaths, removalError)

    const thrown = await publishThenFail(createdPaths)

    expect(thrown).toBeInstanceOf(AggregateError)
    expect(thrown.cause).toBe(original)
    expect(thrown.errors).toHaveLength([original, removalError].length)
    expect(thrown.errors[0]).toBe(original)
    expect(thrown.errors[1]).toBe(removalError)
    expect(stuck).toHaveLength(1)
    expect(thrown.message).toContain(stuck[0])
  },
)

function signalListenerCounts() {
  return SIGNALS.map((signal) => process.listenerCount(signal))
}

/** Records the listener counts at each lock removal, then removes the lock or throws. */
function observeLockRemoval(removalFailure) {
  const observed = []
  vi.mocked(rmSync).mockImplementation((...args) => {
    observed.push(signalListenerCounts())
    if (removalFailure) throw removalFailure
    return realFs.rmSync(...args)
  })
  return observed
}

it.each([
  ['succeeds', undefined],
  ['fails', systemError('EACCES')],
])(
  'keeps its signal listeners until lock removal %s, then removes them',
  async (_outcome, removalFailure) => {
    const baseline = signalListenerCounts()
    const observed = observeLockRemoval(removalFailure)

    await withStoreWriter(storeDir, async () => {}).catch((error) => {
      if (error !== removalFailure) throw error
    })

    expect(observed).toEqual([baseline.map((count) => count + 1)])
    expect(signalListenerCounts()).toEqual(baseline)
  },
)

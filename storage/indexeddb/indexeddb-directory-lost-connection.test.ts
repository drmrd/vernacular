import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { stubIndexedDb, type FakeDatabase } from './fake-database-test-support'
import { IndexedDbDirectory } from './indexeddb-directory'
import {
  OPERATIONS_ON_THE_STORED_FILE,
  STORED_BYTES,
  STORED_PATH,
} from './lost-connection-test-support'

const CALLS_AT_ONCE = 10
const NEW_BYTES = Uint8Array.of(2)

let database: FakeDatabase
let directory: IndexedDbDirectory

describe('IndexedDbDirectory after the browser closes its connection', () => {
  beforeEach(async () => {
    database = stubIndexedDb()
    directory = new IndexedDbDirectory('lost-connection-test')
    await directory.writeFile(STORED_PATH, STORED_BYTES)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  describeTheNextCalls()
  describeANewConnectionThatFailsToo()
  describeWhatIsLeftAlone()
})

function describeTheNextCalls(): void {
  it('writes and reads again once the browser reports the closed connection', async () => {
    database.liveConnection.close()
    database.liveConnection.report('close')

    await directory.writeFile(STORED_PATH, NEW_BYTES)

    expect(await directory.readFile(STORED_PATH)).toEqual(NEW_BYTES)
    expect(database.openCount).toBe(2)
  })

  it.each(OPERATIONS_ON_THE_STORED_FILE)(
    '$operation succeeds when the connection closed with no report',
    async ({ run, expected }) => {
      database.liveConnection.close()

      expect(await run(directory)).toEqual(expected)
    },
  )

  it('opens one new connection for ten calls that meet the closed one at once', async () => {
    database.liveConnection.close()

    const reads = await Promise.all(
      Array.from({ length: CALLS_AT_ONCE }, () => directory.readFile(STORED_PATH)),
    )

    expect(reads).toEqual(Array.from({ length: CALLS_AT_ONCE }, () => STORED_BYTES))
    expect(database.openCount).toBe(2)
  })
}

function describeANewConnectionThatFailsToo(): void {
  it('rejects with the error of the new open and opens again at the next call', async () => {
    database.liveConnection.close()
    database.openFailure = new DOMException('The database is broken.', 'UnknownError')

    await expect(directory.readFile(STORED_PATH)).rejects.toThrow('Failed to open IndexedDB')
    expect(database.openCount).toBe(2)

    database.openFailure = undefined
    expect(await directory.readFile(STORED_PATH)).toEqual(STORED_BYTES)
    expect(database.openCount).toBe(3)
  })

  it('runs a call only once more when the new connection is closed too', async () => {
    database.liveConnection.close()
    database.newConnectionsAreDead = true

    await expect(directory.readFile(STORED_PATH)).rejects.toMatchObject({
      name: 'InvalidStateError',
    })
    expect(database.openCount).toBe(2)

    database.newConnectionsAreDead = false
    expect(await directory.readFile(STORED_PATH)).toEqual(STORED_BYTES)
    expect(database.openCount).toBe(3)
  })
}

function describeWhatIsLeftAlone(): void {
  it('does not repeat a write that fails because the storage is full', async () => {
    const full = new DOMException('The storage is full.', 'QuotaExceededError')
    database.writeFailure = full
    const putsBefore = database.putCount

    await expect(directory.writeFile(STORED_PATH, NEW_BYTES)).rejects.toBe(full)

    expect(database.putCount).toBe(putsBefore + 1)
    expect(database.openCount).toBe(1)
  })

  it.each(['close', 'versionchange'])(
    'keeps the new connection when the old one reports %s late',
    async (report) => {
      const old = database.liveConnection
      old.close()
      await directory.writeFile(STORED_PATH, NEW_BYTES)

      old.report(report)

      expect(await directory.readFile(STORED_PATH)).toEqual(NEW_BYTES)
      expect(database.openCount).toBe(2)
    },
  )
}

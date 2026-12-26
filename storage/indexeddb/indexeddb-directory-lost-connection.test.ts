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
  describeAnotherTabThatAsksToClose()
  describeANewConnectionThatFailsToo()
  describeWhatIsLeftAlone()
})

function describeTheNextCalls(): void {
  it('writes and reads again once the browser reports the closed connection', async () => {
    const closed = database.liveConnection
    closed.close()
    closed.report('close')
    const transactionOfClosed = vi.spyOn(closed, 'transaction')

    await directory.writeFile(STORED_PATH, NEW_BYTES)

    expect(transactionOfClosed).not.toHaveBeenCalled()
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

function describeAnotherTabThatAsksToClose(): void {
  it('closes its connection when another tab asks and opens a new one at the next call', async () => {
    const kept = database.liveConnection

    kept.report('versionchange')

    expect(kept.dead).toBe(true)
    expect(await directory.readFile(STORED_PATH)).toEqual(STORED_BYTES)
    expect(database.openCount).toBe(2)
  })
}

function describeANewConnectionThatFailsToo(): void {
  it('rejects with the error of the new open and opens again at the next call', async () => {
    database.liveConnection.close()
    database.openFailure = new Error('The database is broken.')

    await expect(directory.readFile(STORED_PATH)).rejects.toThrow('The database is broken.')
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
  it.each(['QuotaExceededError', 'AbortError'])(
    'does not repeat a write whose transaction aborts with %s',
    async (name) => {
      const failure = new DOMException('The write was aborted.', name)
      database.writeFailure = failure
      const putsBefore = database.putCount

      await expect(directory.writeFile(STORED_PATH, NEW_BYTES)).rejects.toBe(failure)

      expect(database.putCount).toBe(putsBefore + 1)
      expect(database.openCount).toBe(1)
    },
  )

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

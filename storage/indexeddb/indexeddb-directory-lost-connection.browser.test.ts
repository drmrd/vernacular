import { afterEach, describe, expect, it, vi } from 'vitest'
import { IndexedDbDirectory } from './indexeddb-directory'
import {
  OPERATIONS_ON_THE_STORED_FILE,
  STORED_BYTES,
  STORED_PATH,
} from './lost-connection-test-support'

const createdDatabases: string[] = []

/** A directory that holds the stored file, and the browser's connection that it opened for it. */
async function connectedDirectory(): Promise<{
  directory: IndexedDbDirectory
  connection: IDBDatabase
}> {
  const name = `vernacular-lost-connection-test-${crypto.randomUUID()}`
  createdDatabases.push(name)
  const opens = vi.spyOn(indexedDB, 'open')
  const directory = new IndexedDbDirectory(name)
  await directory.writeFile(STORED_PATH, STORED_BYTES)
  const request = opens.mock.results[0]?.value as IDBOpenDBRequest
  return { directory, connection: request.result }
}

afterEach(() => {
  vi.restoreAllMocks()
  createdDatabases.splice(0).forEach((name) => indexedDB.deleteDatabase(name))
})

describe('IndexedDbDirectory after a real browser closes its connection', () => {
  it('writes and reads again once the browser reports the closed connection', async () => {
    const { directory, connection } = await connectedDirectory()
    connection.close()
    connection.dispatchEvent(new Event('close'))

    await directory.writeFile(STORED_PATH, Uint8Array.of(2))

    expect(await directory.readFile(STORED_PATH)).toEqual(Uint8Array.of(2))
  })

  it.each(OPERATIONS_ON_THE_STORED_FILE)(
    '$operation succeeds when the connection closed with no report',
    async ({ run, expected }) => {
      const { directory, connection } = await connectedDirectory()
      connection.close()

      expect(await run(directory)).toEqual(expected)
    },
  )
})

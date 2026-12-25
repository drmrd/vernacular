import { vi } from 'vitest'
import { FILES_STORE, type FileRecord } from './indexeddb-requests'

/** Reports an event as the browser's objects do: to the `on<type>` handler and to listeners. */
class Reporter extends EventTarget {
  report(type: string): void {
    const event = new Event(type)
    const handler: unknown = Reflect.get(this, `on${type}`)
    if (typeof handler === 'function') handler.call(this, event)
    this.dispatchEvent(event)
  }
}

class FakeRequest extends Reporter {
  result: unknown = undefined
  error: unknown = null
}

class FakeKeyRange {
  constructor(readonly includes: (key: string) => boolean) {}

  static bound(lower: string, upper: string, ...[lowerOpen, upperOpen]: boolean[]): FakeKeyRange {
    return new FakeKeyRange(
      (key) => (lowerOpen ? key > lower : key >= lower) && (upperOpen ? key < upper : key <= upper),
    )
  }
}

const objectStoreNames = { contains: (name: string) => name === FILES_STORE }

/** A transaction commits, or aborts, once every request made on it has been answered. */
class FakeTransaction extends Reporter {
  error: unknown = null
  readonly objectStoreNames = objectStoreNames
  private unanswered = 0
  private ended = false

  constructor(private readonly database: FakeDatabase) {
    super()
  }

  objectStore() {
    const { files } = this.database
    const keys = (query: string | FakeKeyRange) =>
      [...files.keys()]
        .filter((key) => (typeof query === 'string' ? key === query : query.includes(key)))
        .sort()
    return {
      transaction: this,
      get: (key: string) => this.answer(() => files.get(key)),
      getAllKeys: (range?: FakeKeyRange) =>
        this.answer(() => (range ? keys(range) : [...files.keys()].sort())),
      delete: (query: string | FakeKeyRange) =>
        this.answer(() => keys(query).forEach((key) => files.delete(key))),
      put: (record: FileRecord) => this.put(record),
    }
  }

  private put(record: FileRecord): FakeRequest {
    this.database.putCount += 1
    const failure = this.database.writeFailure
    this.error = failure ?? null
    return this.answer(() => {
      if (!failure) this.database.files.set(record.path, record)
    })
  }

  private answer(run: () => unknown): FakeRequest {
    const request = new FakeRequest()
    this.unanswered += 1
    setTimeout(() => {
      request.result = run()
      this.unanswered -= 1
      request.report('success')
      setTimeout(() => this.end())
    })
    return request
  }

  private end(): void {
    if (this.ended || this.unanswered > 0) return
    this.ended = true
    this.report(this.error ? 'abort' : 'complete')
  }
}

/** One connection. Once it is dead, it refuses every new transaction, as the browser does. */
export class FakeConnection extends Reporter {
  dead = false
  readonly objectStoreNames = objectStoreNames

  constructor(private readonly database: FakeDatabase) {
    super()
  }

  transaction(): FakeTransaction {
    if (this.dead) {
      throw new DOMException('The database connection is closing.', 'InvalidStateError')
    }
    return new FakeTransaction(this.database)
  }

  createObjectStore(): void {}

  close(): void {
    this.dead = true
  }
}

/** An `indexedDB` with one `files` store that outlives the connections to it. */
export class FakeDatabase {
  readonly files = new Map<string, FileRecord>()
  readonly connections: FakeConnection[] = []
  openCount = 0
  putCount = 0
  /** When set, each following open fails with this error. */
  openFailure: DOMException | undefined
  /** When set, each following connection is dead from the start. */
  newConnectionsAreDead = false
  /** When set, each following write aborts its transaction with this error. */
  writeFailure: DOMException | undefined

  open(): FakeRequest {
    this.openCount += 1
    const request = new FakeRequest()
    setTimeout(() => this.finishOpen(request))
    return request
  }

  get liveConnection(): FakeConnection {
    const connection = this.connections.at(-1)
    if (!connection) throw new Error('nothing has opened the database yet')
    return connection
  }

  private finishOpen(request: FakeRequest): void {
    if (this.openFailure) {
      request.error = this.openFailure
      request.report('error')
      return
    }
    const connection = new FakeConnection(this)
    connection.dead = this.newConnectionsAreDead
    this.connections.push(connection)
    request.result = connection
    request.report('success')
  }
}

/** Puts a fake in place of `indexedDB`; `vi.unstubAllGlobals()` takes it away again. */
export function stubIndexedDb(): FakeDatabase {
  const database = new FakeDatabase()
  vi.stubGlobal('indexedDB', { open: () => database.open() })
  vi.stubGlobal('IDBKeyRange', FakeKeyRange)
  return database
}

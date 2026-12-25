/**
 * Test support: the File System Access directory tree in memory, for the code that takes a
 * `FileSystemDirectoryHandle`. As in a browser, a new file has 0 bytes until a writable closes,
 * and an existing file keeps its bytes until then. A lookup of an absent name throws a
 * `NotFoundError`, and a lookup of the other kind of entry throws a `TypeMismatchError`.
 */

/** A call that a test can make fail. */
export type FailingStep = 'createWritable' | 'write' | 'close' | 'removeEntry'

export interface FakeFileSystemRoot {
  readonly handle: FileSystemDirectoryHandle
  /** The name of each entry that `removeEntry` was asked to remove, in order. */
  readonly removals: readonly string[]
  /** Makes the next call of `step`, on any entry of the tree, reject with `error`. */
  failNext(step: FailingStep, error: Error): void
}

class Faults {
  readonly removals: string[] = []
  private readonly pending = new Map<FailingStep, Error>()

  failNext(step: FailingStep, error: Error): void {
    this.pending.set(step, error)
  }

  check(step: FailingStep): void {
    const error = this.pending.get(step)
    if (error === undefined) return
    this.pending.delete(step)
    throw error
  }
}

function joined(chunks: readonly Uint8Array[]): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(chunks.reduce((length, chunk) => length + chunk.byteLength, 0))
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.byteLength
  }
  return bytes
}

class FakeWritable {
  private readonly chunks: Uint8Array[] = []
  private errored = false

  constructor(
    private readonly faults: Faults,
    private readonly commit: (bytes: Uint8Array<ArrayBuffer>) => void,
  ) {}

  async write(data: Uint8Array): Promise<void> {
    this.attempt('write')
    this.chunks.push(Uint8Array.from(data))
  }

  async close(): Promise<void> {
    this.attempt('close')
    this.commit(joined(this.chunks))
  }

  /** A stream that failed cannot be aborted, as in a browser. */
  async abort(): Promise<void> {
    if (this.errored) throw new TypeError('the stream is errored')
  }

  private attempt(step: FailingStep): void {
    try {
      this.faults.check(step)
    } catch (error) {
      this.errored = true
      throw error
    }
  }
}

class FakeFile {
  readonly kind = 'file'
  private content = new Uint8Array(0)
  private modified = Date.now()

  constructor(
    readonly name: string,
    private readonly faults: Faults,
  ) {}

  async getFile() {
    const content = this.content.slice()
    return {
      name: this.name,
      size: content.byteLength,
      lastModified: this.modified,
      arrayBuffer: async () => content.buffer,
    }
  }

  async createWritable(): Promise<FakeWritable> {
    this.faults.check('createWritable')
    return new FakeWritable(this.faults, (bytes) => {
      this.content = bytes
      this.modified = Date.now()
    })
  }
}

type FakeEntry = FakeDirectory | FakeFile

interface LookupOptions {
  readonly create?: boolean
}

class FakeDirectory {
  readonly kind = 'directory'
  private readonly children = new Map<string, FakeEntry>()

  constructor(
    readonly name: string,
    private readonly faults: Faults,
  ) {}

  async getDirectoryHandle(name: string, options: LookupOptions = {}): Promise<FakeDirectory> {
    const found = this.lookUp(name, options, () => new FakeDirectory(name, this.faults))
    if (found instanceof FakeDirectory) return found
    throw new DOMException(`${name} is a file`, 'TypeMismatchError')
  }

  async getFileHandle(name: string, options: LookupOptions = {}): Promise<FakeFile> {
    const found = this.lookUp(name, options, () => new FakeFile(name, this.faults))
    if (found instanceof FakeFile) return found
    throw new DOMException(`${name} is a directory`, 'TypeMismatchError')
  }

  async removeEntry(name: string, options: { recursive?: boolean } = {}): Promise<void> {
    this.faults.removals.push(name)
    this.faults.check('removeEntry')
    const found = this.lookUp(name, {}, () => new FakeFile(name, this.faults))
    if (found instanceof FakeDirectory && found.children.size > 0 && !options.recursive) {
      throw new DOMException(`${name} is not empty`, 'InvalidModificationError')
    }
    this.children.delete(name)
  }

  async *entries(): AsyncGenerator<[string, FakeEntry]> {
    yield* [...this.children]
  }

  async *keys(): AsyncGenerator<string> {
    yield* [...this.children.keys()]
  }

  async *values(): AsyncGenerator<FakeEntry> {
    yield* [...this.children.values()]
  }

  [Symbol.asyncIterator](): AsyncGenerator<[string, FakeEntry]> {
    return this.entries()
  }

  private lookUp(name: string, options: LookupOptions, make: () => FakeEntry): FakeEntry {
    const found = this.children.get(name)
    if (found !== undefined) return found
    if (!options.create) throw new DOMException(`${name} is absent`, 'NotFoundError')
    const made = make()
    this.children.set(name, made)
    return made
  }
}

/** A fresh, empty tree. */
export function fakeFileSystemRoot(): FakeFileSystemRoot {
  const faults = new Faults()
  const root = new FakeDirectory('', faults)
  return {
    handle: root as unknown as FileSystemDirectoryHandle,
    removals: faults.removals,
    failNext: (step, error) => faults.failNext(step, error),
  }
}

import type { DirectoryPort } from './directory-port'

/** A view of `root` that forwards every operation to the path that `prefixed` gives. */
export abstract class ForwardingDirectory implements DirectoryPort {
  constructor(private readonly root: DirectoryPort) {}

  /** The path in `root` that stands for `path`. */
  protected abstract prefixed(path: string): string

  readFile(path: string): Promise<Uint8Array | undefined> {
    return this.root.readFile(this.prefixed(path))
  }

  writeFile(path: string, bytes: Uint8Array): Promise<void> {
    return this.root.writeFile(this.prefixed(path), bytes)
  }

  removeFile(path: string): Promise<void> {
    return this.root.removeFile(this.prefixed(path))
  }

  removeTree(prefix: string): Promise<void> {
    return this.root.removeTree(this.prefixed(prefix))
  }

  list(prefix: string): Promise<string[]> {
    return this.root.list(this.prefixed(prefix))
  }

  modifiedAt(path: string): Promise<string | undefined> {
    return this.root.modifiedAt(this.prefixed(path))
  }

  byteLengthOf(path: string): Promise<number | undefined> {
    return this.root.byteLengthOf(this.prefixed(path))
  }
}

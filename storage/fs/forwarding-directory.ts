import type { DirectoryPort } from './directory-port'

/** A view of `root` that forwards every operation to the path that `pathInRoot` gives. */
export abstract class ForwardingDirectory implements DirectoryPort {
  constructor(private readonly root: DirectoryPort) {}

  /** The path in `root` that stands for `path`. */
  protected abstract pathInRoot(path: string): string

  readFile(path: string): Promise<Uint8Array | undefined> {
    return this.root.readFile(this.pathInRoot(path))
  }

  writeFile(path: string, bytes: Uint8Array): Promise<void> {
    return this.root.writeFile(this.pathInRoot(path), bytes)
  }

  removeFile(path: string): Promise<void> {
    return this.root.removeFile(this.pathInRoot(path))
  }

  removeTree(prefix: string): Promise<void> {
    return this.root.removeTree(this.pathInRoot(prefix))
  }

  list(prefix: string): Promise<string[]> {
    return this.root.list(this.pathInRoot(prefix))
  }

  modifiedAt(path: string): Promise<string | undefined> {
    return this.root.modifiedAt(this.pathInRoot(path))
  }

  byteLengthOf(path: string): Promise<number | undefined> {
    return this.root.byteLengthOf(this.pathInRoot(path))
  }
}

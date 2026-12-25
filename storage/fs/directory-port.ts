/**
 * Flat, path-keyed async file surface. Paths use forward slashes and no leading
 * slash (for example `vernacular.json`, `.house-autosave/snapshot.json`,
 * `<id>/vernacular.json`). The single seam durable stores read and write through,
 * so the folder codec is testable against an in-memory fake.
 */
export interface DirectoryPort {
  /** Bytes at `path`, or undefined when no file exists there. */
  readFile(path: string): Promise<Uint8Array | undefined>
  /** Write bytes at `path`, creating parent directories as needed. */
  writeFile(path: string, bytes: Uint8Array): Promise<void>
  /** Remove the file at `path`; a no-op when absent. */
  removeFile(path: string): Promise<void>
  /**
   * Immediate child segment names directly under directory `prefix` (use `''`
   * for the root). For keys `a/p.json`, `a/.house-autosave/x`, `b/p.json`:
   * list('') -> ['a','b']; list('a') -> ['p.json','.house-autosave'];
   * list('a/.house-autosave') -> ['x']. Order is not guaranteed.
   *
   * A path that refers to a stored file returns `[]`: a file has no children.
   * Callers such as OpfsProjectStore's recursive delete use this leaf invariant
   * to tell files (empty listing) apart from directories (non-empty listing).
   */
  list(prefix: string): Promise<string[]>
  /**
   * Remove the directory at `prefix` with everything under it, and nothing
   * else. Resolves when nothing is there. A file at `prefix` itself stays.
   */
  removeTree(prefix: string): Promise<void>
  /**
   * The ISO 8601 time of the last change of the file at `path`, or undefined
   * when no file is there.
   */
  modifiedAt(path: string): Promise<string | undefined>
  /** The number of bytes of the file at `path`, or undefined when no file is there. */
  byteLengthOf(path: string): Promise<number | undefined>
}

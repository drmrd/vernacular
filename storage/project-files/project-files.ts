import type { AssetCache } from '../asset-cache'
import type { DirectoryPort } from '../fs/directory-port'

/**
 * Where projects live as bytes. A store of this kind moves bytes; it does not
 * parse, migrate, graft, or validate them.
 */
export interface ProjectFiles {
  /** True when the bytes survive a reload of the page. */
  readonly durable: boolean
  /**
   * A store of this browser did not answer at the start, so projects can exist that this one does
   * not list.
   */
  readonly mayMissProjects: boolean
  /** The ids that hold a document file. Never reads the file. */
  ids(): Promise<string[]>
  /**
   * Whether this store can hold a project under the id. A read of an id it does not hold finds
   * nothing; a write to one is refused by `projectDirectory`, which throws.
   */
  holds(id: string): boolean
  /** One project's directory: vernacular.json, .house-backups/, .house-autosave/. */
  projectDirectory(id: string): DirectoryPort
  /** The asset cache that this project reads and writes. */
  assetsFor(id: string): AssetCache
  /**
   * Makes the project's own asset store hold the given assets, reading from wherever else this
   * kind of store can reach. A kind with nothing to copy from does nothing. Rejects with the
   * error of the first failed read or write. A save calls this before it writes the document or a
   * backup; assets that were copied before a failure stay in the folder.
   */
  prepareAssets(id: string, contentHashes: readonly string[]): Promise<void>
}

/** A project that was never saved, with the time of its newest snapshot. */
export interface RecoverableProject {
  readonly id: string
  readonly newestSnapshotAt: number
}

/** Project files that can also delete a whole project. */
export interface RemovableProjectFiles extends ProjectFiles {
  /** Removes every file of the project and leaves no empty directory. */
  remove(id: string): Promise<void>
  /**
   * The projects whose directory holds no document file or an empty one, and at least one copy
   * that restores: a timestamped rolling snapshot or a non-empty recovered copy, whose bytes
   * decode. Each comes with the time of its newest snapshot, ordered from oldest to newest by that
   * time, with the id ascending on a tie. A project whose copies are all empty or undecodable is
   * left out. A copy that cannot be read is no verdict on its bytes, so the project stays listed;
   * a recovered copy that cannot be read counts as absent for the time while a rolling snapshot
   * gives it. A project with no time to find, whose listing fails, or whose plan file size cannot
   * be read is skipped.
   */
  recoverableProjects(): Promise<RecoverableProject[]>
  /**
   * Every project directory that holds no document file, sorted, whatever else it holds. No file is
   * read, so a project that `recoverableProjects` leaves out is here too. Rejects when a listing
   * fails.
   */
  idsWithoutDocument(): Promise<string[]>
  /**
   * Removes the named assets from the shared pool. A value that is not a content hash is skipped.
   * Resolves when an asset is absent. Rejects when a removal fails; assets before it are removed.
   */
  removeAssets(contentHashes: readonly string[]): Promise<void>
}

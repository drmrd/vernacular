import type { CodecOptions } from '../core'
import type { WorkspaceDocumentStore } from './documents/document-store'
import type { AssetCache } from './asset-cache'
import { fileSystemMayHoldProjects, noteFileSystemUse } from './opfs/file-system-use'
import { OpfsProjectStore } from './opfs/opfs-project-store'
import { idsOfFileSystem, noteSecondNames, readSecondNames } from './opfs/second-names-note'
import type { DirectoryPort } from './fs/directory-port'
import { FileSystemDirectory } from './fs/file-system-directory'
import { SecondNamesDirectory } from './fs/second-names-directory'
import { spanDirectories } from './fs/spanning-directory'
import { DirectoryAssetCache } from './directory-asset-cache'
import { DEFAULT_OPEN_WAIT_MILLISECONDS, IndexedDbDirectory } from './indexeddb/indexeddb-directory'
import {
  DEFAULT_PROJECT_DATABASE_NAME,
  IndexedDbProjectStore,
} from './indexeddb/indexeddb-project-store'
import { WorkspaceFiles } from './project-files/workspace-files'
import type { WorkspaceStoreOptions } from './project-files/workspace-store-options'
import type { ProjectIndex } from './project-index/project-index'

/**
 * A durable project store paired with the asset cache that backs it. Resolved
 * once at boot so the editor saves the project document and its content-addressed
 * assets (underlay rasters) to the same place. See ADR-0042.
 */
export interface ProjectStorage {
  store: WorkspaceDocumentStore
  assets: AssetCache
}

/** The directory that a start works on, and whether a store of this browser is missing from it. */
interface ReachedDirectory {
  readonly directory: DirectoryPort
  readonly mayMissProjects: boolean
}

/**
 * Whether an earlier start may have left projects in IndexedDB. A browser that cannot say which
 * databases exist, or does not answer in time, counts as one that has the database.
 */
async function mayHaveProjectDatabase(): Promise<boolean> {
  if (typeof indexedDB === 'undefined') {
    return false
  }
  const noAnswer = new Promise<undefined>((resolve) => {
    setTimeout(resolve, DEFAULT_OPEN_WAIT_MILLISECONDS)
  })
  try {
    const databases = await Promise.race([indexedDB.databases(), noAnswer])
    return (
      databases === undefined ||
      databases.some(({ name }) => name === DEFAULT_PROJECT_DATABASE_NAME)
    )
  } catch {
    return true
  }
}

/** `primary` with the projects of IndexedDB beside its own, or alone when those cannot be listed. */
async function withProjectDatabase(primary: DirectoryPort): Promise<ReachedDirectory> {
  if (!(await mayHaveProjectDatabase())) {
    return { directory: primary, mayMissProjects: false }
  }
  try {
    const other = new IndexedDbDirectory(DEFAULT_PROJECT_DATABASE_NAME)
    const directory = await spanDirectories(primary, other, noteSecondNames)
    return { directory, mayMissProjects: false }
  } catch {
    return { directory: primary, mayMissProjects: true }
  }
}

/**
 * Build the OPFS-backed pair from one origin-private-file-system directory: the
 * OpfsProjectStore writes each project under its id-named subdirectory, and a
 * DirectoryAssetCache over the same root stores asset bytes at `assets/<hash>`,
 * a sibling of the per-project folders so identical rasters deduplicate across
 * projects in the store. The projects that a start on IndexedDB left there are listed too, and
 * each stays in the database that holds it. The browser is marked as one that has used the file
 * system, so that a later start that cannot reach it knows of the projects there, and the second
 * names of the projects in the database are noted for such a start (ADR-0318).
 */
export async function createOpfsProjectStorage(
  root: FileSystemDirectoryHandle,
  options?: CodecOptions,
): Promise<ProjectStorage> {
  noteFileSystemUse('used')
  const { directory, mayMissProjects } = await withProjectDatabase(new FileSystemDirectory(root))
  return {
    store: new OpfsProjectStore(directory, { ...options, mayMissProjects }),
    assets: new DirectoryAssetCache(directory),
  }
}

/** The IndexedDB project store and the asset cache, both over one directory. */
function databaseStorage(
  directory: DirectoryPort,
  options?: WorkspaceStoreOptions,
): ProjectStorage {
  return {
    store: new IndexedDbProjectStore(directory, options),
    assets: new DirectoryAssetCache(directory),
  }
}

/**
 * The default pair for hosts without OPFS: one IndexedDB directory serves both the IndexedDB
 * project store and a DirectoryAssetCache, so asset bytes sit in the shared pool at `assets/`
 * and survive a reload, as they do on the OPFS backend (ADR-0042).
 */
export function createDefaultProjectStorage(options?: CodecOptions): ProjectStorage {
  return databaseStorage(new IndexedDbDirectory(DEFAULT_PROJECT_DATABASE_NAME), options)
}

/**
 * The IndexedDB pair of a start whose probe of the file system failed. The store says that projects
 * may be missing when the file system may hold some. A project that the last start on both stores
 * listed under a second name keeps it, and no delete goes through under an id that can mean a
 * project of the file system (ADR-0318).
 */
export async function createFallbackProjectStorage(
  index: ProjectIndex,
  options?: CodecOptions,
): Promise<ProjectStorage> {
  const names = readSecondNames()
  const database = new IndexedDbDirectory(DEFAULT_PROJECT_DATABASE_NAME)
  const directory = new SecondNamesDirectory(database, names ?? {})
  const stored = new WorkspaceFiles(directory, { durable: true })
  const mayMissProjects = await fileSystemMayHoldProjects(stored, index)
  const unreachedIds = mayMissProjects ? idsOfFileSystem(names) : []
  return databaseStorage(directory, { ...options, mayMissProjects, unreachedIds })
}

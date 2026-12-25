import type { AssetCache } from '../asset-cache'
import { ASSET_DIRECTORY_PREFIX, assetPathFor, DirectoryAssetCache } from '../directory-asset-cache'
import type { DirectoryPort } from '../fs/directory-port'
import { SubdirectoryPort } from '../fs/subdirectory-port'
import { AUTOSAVE_DIRECTORY, SnapshotStore } from '../snapshots/snapshot-store'
import { isContentHash } from '../zip/archive-layout'
import { assertProjectId } from './project-id-guard'
import { listsDocumentFile, PROJECT_FILE } from './project-file-name'
import type { RecoverableProject, RemovableProjectFiles } from './project-files'

const RECOVERY_LOOKUP_FAILED = 'Could not look up the recovery snapshots of never-saved project'
const DIRECTORY_LISTING_FAILED = 'Could not list the files of project directory'
const PLAN_FILE_SIZE_FAILED = 'Could not read the size of the plan file of project'

/**
 * Many projects in one root: each project lives in a directory named by its id,
 * and one asset pool at `assets/` is shared by all of them.
 */
export class WorkspaceFiles implements RemovableProjectFiles {
  readonly durable: boolean
  readonly mayMissProjects: boolean
  private readonly sharedAssets: AssetCache

  constructor(
    private readonly root: DirectoryPort,
    options: { durable: boolean; mayMissProjects?: boolean },
  ) {
    this.durable = options.durable
    this.mayMissProjects = options.mayMissProjects ?? false
    this.sharedAssets = new DirectoryAssetCache(root)
  }

  async ids(): Promise<string[]> {
    const { candidates, listings } = await this.projectListings((name) => this.root.list(name))
    return candidates.filter((_name, index) => listsDocumentFile(listings[index] ?? [])).sort()
  }

  async idsWithoutDocument(): Promise<string[]> {
    const { candidates, listings } = await this.projectListings((name) => this.root.list(name))
    return candidates.filter((_name, index) => !listsDocumentFile(listings[index] ?? [])).sort()
  }

  async recoverableProjects(): Promise<RecoverableProject[]> {
    const { candidates, listings } = await this.projectListings((name) =>
      this.listProjectOrWarn(name),
    )
    const neverSaved = await Promise.all(
      candidates.map((name, index) => this.isNeverSaved(name, listings[index] ?? [])),
    )
    const withoutDocument = candidates.filter((_name, index) => neverSaved[index])
    const newestTimes = await Promise.all(
      withoutDocument.map((name) => this.newestTimeOrWarn(name)),
    )
    const timed = withoutDocument
      .map((id, index) => ({ id, newestSnapshotAt: newestTimes[index] }))
      .filter((entry): entry is RecoverableProject => entry.newestSnapshotAt !== undefined)
    const restorable = await Promise.all(
      timed.map((entry) => this.hasRestorableCopyOrKeep(entry.id)),
    )
    return timed
      .filter((_entry, index) => restorable[index])
      .sort(
        (left, right) =>
          left.newestSnapshotAt - right.newestSnapshotAt || (left.id < right.id ? -1 : 1),
      )
  }

  /** An interrupted first save leaves an empty plan file, which holds no document. */
  private async isNeverSaved(name: string, listing: readonly string[]): Promise<boolean> {
    return (
      listing.includes(AUTOSAVE_DIRECTORY) &&
      (!listsDocumentFile(listing) || (await this.hasEmptyPlanFileOrWarn(name)))
    )
  }

  private async hasEmptyPlanFileOrWarn(name: string): Promise<boolean> {
    try {
      return (await this.root.byteLengthOf(`${name}/${PROJECT_FILE}`)) === 0
    } catch (error) {
      console.warn(`${PLAN_FILE_SIZE_FAILED} "${name}"; it is left out of the recovery list`, error)
      return false
    }
  }

  private listProjectOrWarn(name: string): Promise<string[]> {
    return this.root.list(name).catch((error: unknown): string[] => {
      console.warn(
        `${DIRECTORY_LISTING_FAILED} "${name}"; it is left out of the recovery list`,
        error,
      )
      return []
    })
  }

  /** A rejected check is no verdict on the bytes, so the project stays listed. */
  private hasRestorableCopyOrKeep(name: string): Promise<boolean> {
    return new SnapshotStore(new SubdirectoryPort(this.root, name))
      .hasRestorableCopy()
      .catch(() => true)
  }

  private newestTimeOrWarn(name: string): Promise<number | undefined> {
    return new SnapshotStore(new SubdirectoryPort(this.root, name))
      .newestSnapshotTime()
      .catch((error: unknown) => {
        console.warn(
          `${RECOVERY_LOOKUP_FAILED} "${name}"; it is left out of the recovery list`,
          error,
        )
        return undefined
      })
  }

  /** The project directories of the root, each with its listing at the same index. */
  private async projectListings(
    listProject: (name: string) => Promise<string[]>,
  ): Promise<{ candidates: string[]; listings: string[][] }> {
    const names = await this.root.list('')
    const candidates = names.filter((name) => name !== ASSET_DIRECTORY_PREFIX)
    const listings = await Promise.all(candidates.map(listProject))
    return { candidates, listings }
  }

  /**
   * True for every id, as a workspace is one root for all projects. An id that cannot name a
   * project directory (empty, with a slash, a dot segment, the name of the asset pool) is still
   * refused with `InvalidProjectIdError` when `projectDirectory` is asked for it.
   */
  holds(_id: string): boolean {
    void _id
    return true
  }

  projectDirectory(id: string): DirectoryPort {
    assertProjectId(id)
    return new SubdirectoryPort(this.root, id)
  }

  /** The shared pool, whichever project asks. */
  assetsFor(_id: string): AssetCache {
    void _id
    return this.sharedAssets
  }

  /** Nothing to copy: the shared pool is the only pool. */
  async prepareAssets(): Promise<void> {
    // Intentionally empty: the interface passes an id and hashes, which a workspace has no use for.
  }

  async remove(id: string): Promise<void> {
    assertProjectId(id)
    await this.root.removeTree(id)
  }

  async removeAssets(contentHashes: readonly string[]): Promise<void> {
    for (const contentHash of contentHashes) {
      if (isContentHash(contentHash)) {
        await this.root.removeFile(assetPathFor(contentHash))
      }
    }
  }
}

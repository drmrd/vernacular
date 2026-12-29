import { decodeDocument } from '../../core'
import type {
  CodecOptions,
  DecodeFailure,
  DecodeResult,
  FormatFault,
  GraftDropped,
  Project,
} from '../../core'
import type { AssetCache } from '../asset-cache'
import type { DirectoryPort } from '../fs/directory-port'
import { InvalidProjectIdError } from '../project-files/project-id-guard'
import { listsDocumentFile, PROJECT_FILE } from '../project-files/project-file-name'
import type { WorkspaceStoreOptions } from '../project-files/workspace-store-options'
import type {
  ProjectFiles,
  RecoverableProject,
  RemovableProjectFiles,
} from '../project-files/project-files'
import { ProjectNotFoundError } from '../project-store'
import { keepUnreadablePrevious, writeBackup, storedVersionOf } from './document-backups'
import { warnAboutEncodeProblems } from './open-decoded'
import { keepFileThatSaveReplaces, type WrittenCopy } from './keep-before-restore'
import { createProjectSnapshots, type ProjectSnapshots } from './project-snapshots'
import { hashesToCopy, replaceStoredDocument } from './replace-stored'
import { encodeForSave, type SecondFileWritten } from './save-target'
import {
  latestChangeOf,
  listSecondFiles,
  promoteSecondFileIn,
  readNewestSecondFile,
  readStoredTwoFiles,
  secondFileBesideMain,
  setAsideSecondFilesIn,
  type SecondFileBytes,
  type SecondFileChange,
  type SecondFileEntry,
  type SecondFileState,
  type StoredTwoFiles,
  type TwoDocumentFiles,
} from './second-file'
import { listRecoveryCopies, readRecoveryCopy } from './recovery-copies'
import type { ChosenRecoveryCopy, RecoveryCopy, RecoveryCopyRead } from './recovery-copies'
import { toStoreRead, type DecodedRead, type StoredRead, type StoreRead } from './store-read'
import { listProjectFiles, type StoredFilesChoice } from './stored-files'

export type { StoreRead, StoreReadFailure } from './store-read'

/** What a save found, besides the write itself. */
export interface SaveReport {
  readonly faults: readonly FormatFault[]
  /** True when a copy of the last stored file that passed the check was kept before this write. */
  readonly backedUp: boolean
  /** Why this save wrote with no graft; undefined when it grafted or had no previous file. */
  readonly graftDropped?: GraftDropped
  /** The time of last change of the document file after the write; absent when the store cannot tell. */
  readonly lastChangedAt?: string
  /** Set when the save wrote the second file because the main file is newer than this build. */
  readonly secondFile?: SecondFileWritten
}

/** What a replace of the stored document did: it wrote, or it found faults and wrote nothing. */
export type ReplaceReport =
  | { readonly replaced: true }
  | { readonly replaced: false; readonly faults: readonly FormatFault[] }

/** One listed project: its id and when its document file last changed. */
export interface ProjectSummary {
  readonly id: string
  readonly lastChangedAt: string | undefined
}

/** Document bytes that a read decodes, the outcome of that decode, and the second files beside them. */
interface FileToRead {
  readonly directory: DirectoryPort
  readonly bytes: Uint8Array
  readonly result: DecodeResult
  readonly secondFile: SecondFileState | undefined
  readonly listed: SecondFileEntry[]
}

/**
 * Puts the document codec in front of any byte store, so no store can skip a step. It decodes on
 * read and encodes on write, keeps the migration backup before a migrated document reaches the
 * caller, and keeps a backup of the last sound file before a save writes a document that fails the
 * check.
 */
export class DocumentStore {
  readonly durable: boolean
  /**
   * A store of this browser did not answer at the start, so projects can exist that this one does
   * not list.
   */
  readonly mayMissProjects: boolean

  constructor(
    protected readonly files: ProjectFiles,
    private readonly options?: CodecOptions,
  ) {
    this.durable = files.durable
    this.mayMissProjects = files.mayMissProjects
  }

  /**
   * The projects that hold a document, sorted by id. Reads no document. A project whose time of
   * last change cannot be read is listed with `lastChangedAt` undefined; a failure to list the ids
   * themselves still rejects.
   */
  async list(): Promise<ProjectSummary[]> {
    const ids = [...(await this.files.ids())].sort()
    return Promise.all(ids.map(async (id) => ({ id, lastChangedAt: await this.changedAt(id) })))
  }

  /**
   * Whether this store holds the project: its own directory lists a document file. Lists only that
   * directory and reads no file. An id that cannot name a project directory is not held.
   */
  async holdsProject(id: string): Promise<boolean> {
    try {
      return (
        this.files.holds(id) && listsDocumentFile(await this.files.projectDirectory(id).list(''))
      )
    } catch (error) {
      if (error instanceof InvalidProjectIdError) {
        return false
      }
      throw error
    }
  }

  /** The latest change of a document file, or undefined whenever it cannot be read, for any reason. */
  private async changedAt(id: string, listed?: SecondFileEntry[]): Promise<string | undefined> {
    try {
      const directory = this.files.projectDirectory(id)
      return await latestChangeOf(directory, listed ?? (await listSecondFiles(directory)))
    } catch {
      return undefined
    }
  }

  /**
   * Decodes the project's document. A failed decode writes nothing; a migrated one is backed up. A
   * failed listing of the project directory rejects the read of a readable file.
   */
  async read(id: string): Promise<StoreRead> {
    return toStoreRead(await this.readStored(id))
  }

  /**
   * The two document files with their facts, or undefined when the project has no main file that
   * decodes or is newer than the build, or no second file at or below the build's version.
   */
  async twoFiles(id: string): Promise<TwoDocumentFiles | undefined> {
    return (await this.storedTwoFiles(id))?.files
  }

  /** Decodes the second file that `twoFiles` names; not-found when there is none. */
  async readSecondFile(id: string): Promise<StoreRead> {
    const stored = await this.storedTwoFiles(id)
    if (stored === undefined) {
      return toStoreRead(undefined)
    }
    return toStoreRead(await this.finishSecondRead(id, stored.second, stored.listed))
  }

  /** Moves every second file at or below the build's version to the backups if `expected` holds. */
  async setAsideSecondFile(id: string, expected: TwoDocumentFiles): Promise<SecondFileChange> {
    return setAsideSecondFilesIn(this.files.projectDirectory(id), expected, this.options)
  }

  /** Makes the main file hold the second file's bytes, if `expected` still holds and it decodes. */
  async promoteSecondFile(id: string, expected: TwoDocumentFiles): Promise<SecondFileChange> {
    return promoteSecondFileIn(this.files.projectDirectory(id), expected, this.options)
  }

  private async storedTwoFiles(id: string): Promise<StoredTwoFiles | undefined> {
    return this.files.holds(id)
      ? readStoredTwoFiles(this.files.projectDirectory(id), this.options)
      : undefined
  }

  /** The document file and its decoded outcome; undefined when the project has no document file. */
  private async readStored(id: string): Promise<StoredRead | undefined> {
    if (!this.files.holds(id)) {
      return undefined
    }
    const directory = this.files.projectDirectory(id)
    const bytes = await directory.readFile(PROJECT_FILE)
    if (bytes === undefined) {
      return undefined
    }
    const result = decodeDocument(bytes, this.options)
    if (result.ok) {
      const listed = await listSecondFiles(directory)
      const secondFile = secondFileBesideMain(listed, result.value.project.meta.schemaVersion)
      return this.finishRead(id, { directory, bytes, result, secondFile, listed })
    }
    return result.failure.kind === 'newer-version'
      ? this.readBesideNewer(id, directory, result.failure)
      : { failure: result.failure, ...(bytes.length === 0 ? { emptyFile: true } : {}) }
  }

  /** The decode of the newest second file that this build can read, or the newer-version failure. */
  private async readBesideNewer(
    id: string,
    directory: DirectoryPort,
    newerFailure: Extract<DecodeFailure, { readonly kind: 'newer-version' }>,
  ): Promise<StoredRead> {
    const listed = await listSecondFiles(directory)
    const second = await readNewestSecondFile(directory, listed, newerFailure.buildVersion)
    if (second === undefined) {
      return { failure: newerFailure }
    }
    return this.finishSecondRead(id, second, listed)
  }

  /** Decodes a second file's bytes and builds the read that names it as the file read. */
  private async finishSecondRead(
    id: string,
    second: SecondFileBytes,
    listed: SecondFileEntry[],
  ): Promise<StoredRead> {
    return this.finishRead(id, {
      directory: this.files.projectDirectory(id),
      bytes: second.bytes,
      result: decodeDocument(second.bytes, this.options),
      secondFile: { name: second.name, read: 'second' },
      listed,
    })
  }

  /** Keeps the migration backup of a migrated file and builds the read from its decode. */
  private async finishRead(id: string, file: FileToRead): Promise<StoredRead> {
    const { directory, bytes, result, secondFile, listed } = file
    if (!result.ok) {
      return { failure: result.failure }
    }
    if (result.value.migratedFrom !== undefined) {
      await writeBackup(directory, 'pre-migration', { version: result.value.migratedFrom, bytes })
    }
    const lastChangedAt = await this.changedAt(id, listed)
    const decoded: DecodedRead = {
      ok: true,
      value: result.value,
      ...(lastChangedAt === undefined ? {} : { lastChangedAt }),
      ...(secondFile === undefined ? {} : { secondFile }),
    }
    return { decoded }
  }

  /** Removes the plan file when it has no bytes. Does nothing for any other file or none. */
  async removeEmptyPlanFile(id: string): Promise<void> {
    const directory = this.files.projectDirectory(id)
    if ((await directory.byteLengthOf(PROJECT_FILE)) === 0) {
      await directory.removeFile(PROJECT_FILE)
    }
  }

  /**
   * Writes the project over its previous file so unknown data carries over. A failed check never
   * blocks the write; it is reported. The assets the folder lacks are copied first, so a failed
   * copy rejects before any write. It rejects when the read of the previous file, the encode, the
   * asset copy, the copy of an unreadable previous file, the last-valid backup, or the write fails.
   */
  async save(id: string, project: Project): Promise<SaveReport> {
    const directory = this.files.projectDirectory(id)
    const { fileName, previous, encoded, secondFile } = await encodeForSave(
      directory,
      project,
      this.options,
    )
    await this.files.prepareAssets(id, hashesToCopy(project))
    await keepUnreadablePrevious(directory, previous, encoded.graftDropped)
    const backedUp = await this.backUpLastValid(directory, previous, encoded.faults)
    warnAboutEncodeProblems(encoded)
    await directory.writeFile(fileName, encoded.bytes)
    const lastChangedAt = await this.changedAt(id)
    const { faults, graftDropped } = encoded
    return {
      faults,
      backedUp,
      ...(secondFile === undefined ? {} : { secondFile }),
      ...(graftDropped === undefined ? {} : { graftDropped }),
      ...(lastChangedAt === undefined ? {} : { lastChangedAt }),
    }
  }

  /**
   * Copies the file that `save` would write to into the backups as
   * `replaced-by-restore-v<version>-<digest>.json`, byte for byte. `version` is the schema version
   * of the stored bytes, 0 when they do not decode and carry none. Does nothing when that file is
   * missing or empty, or when the same bytes are kept already. Resolves with the copy when this
   * call wrote it. Rejects when the copy cannot be written; it removes and replaces nothing.
   */
  async keepBeforeRestore(id: string): Promise<WrittenCopy | undefined> {
    return keepFileThatSaveReplaces(this.files.projectDirectory(id), this.options)
  }

  /**
   * Replaces the stored document with the project, encoded with no previous document: the main
   * file, or under a newer main file the second file this build reads. Keeps the overwritten bytes
   * as a `pre-repair` backup. Rejects with ProjectNotFoundError when no document is stored.
   */
  async replaceStored(id: string, project: Project): Promise<ReplaceReport> {
    if (!this.files.holds(id)) {
      throw new ProjectNotFoundError(id)
    }
    return replaceStoredDocument(
      {
        id,
        directory: this.files.projectDirectory(id),
        ...(this.options === undefined ? {} : { options: this.options }),
        prepareAssets: (replacement) => this.files.prepareAssets(id, hashesToCopy(replacement)),
      },
      project,
    )
  }

  /**
   * Keeps the previous file when this write breaks the format rules and the previous file did not.
   * The check on the previous file is one more decode of its bytes, made only for a faulty write.
   */
  private async backUpLastValid(
    directory: DirectoryPort,
    previous: Uint8Array | undefined,
    faults: readonly FormatFault[],
  ): Promise<boolean> {
    if (previous === undefined || faults.length === 0) {
      return false
    }
    const previousResult = decodeDocument(previous, this.options)
    if (!previousResult.ok) {
      return false
    }
    const version = storedVersionOf(previousResult)
    await writeBackup(directory, 'last-valid', { version, bytes: previous })
    return true
  }

  snapshots(id: string): ProjectSnapshots {
    return createProjectSnapshots(this.files.projectDirectory(id), this.options)
  }

  assets(id: string): AssetCache {
    return this.files.assetsFor(id)
  }

  /**
   * The project's document files, backups, and recovery snapshots, keyed by their path relative to
   * its directory. `choice` can leave the document files unread. No other file there is read. A
   * project that the store does not hold has no files.
   */
  async storedFiles(
    id: string,
    choice?: StoredFilesChoice,
  ): Promise<ReadonlyMap<string, Uint8Array>> {
    if (!this.files.holds(id)) {
      return new Map()
    }
    return listProjectFiles(this.files.projectDirectory(id), choice)
  }

  /**
   * Every backup and recovery copy kept for the project, newest first. A project that the store
   * does not hold has none.
   */
  async recoveryCopies(id: string): Promise<RecoveryCopy[]> {
    if (!this.files.holds(id)) {
      return []
    }
    return listRecoveryCopies(this.files.projectDirectory(id), this.options)
  }

  /**
   * The project in one listed recovery copy, or why it is refused. A project that the store does
   * not hold has no copy to read.
   */
  async readRecoveryCopy(id: string, chosen: ChosenRecoveryCopy): Promise<RecoveryCopyRead> {
    if (!this.files.holds(id)) {
      return { ok: false, reason: 'changed' }
    }
    return readRecoveryCopy(this.files.projectDirectory(id), chosen, this.options)
  }
}

/** A DocumentStore over files that can delete a whole project. */
export class WorkspaceDocumentStore extends DocumentStore {
  private readonly unreachedIds: ReadonlySet<string>

  constructor(
    private readonly removableFiles: RemovableProjectFiles,
    options?: WorkspaceStoreOptions,
  ) {
    super(removableFiles, options)
    this.unreachedIds = new Set(options?.unreachedIds)
  }

  /**
   * Whether the id means, or may mean, a project of a store that did not answer at the start, so a
   * delete under it could take another project than the user sees.
   */
  mayMeanUnreachedProject(id: string): boolean {
    return this.unreachedIds.has(id)
  }

  /** Removes the project's document, backups, and snapshots, and nothing else. */
  delete(id: string): Promise<void> {
    return this.removableFiles.remove(id)
  }

  /**
   * The projects that hold a recovery snapshot and no document, or an empty plan file in its place,
   * each with the time of its newest snapshot, from the oldest to the newest, ties by id: a project
   * that was never saved. `list` leaves out the ones with no plan file.
   */
  recoverableProjects(): Promise<RecoverableProject[]> {
    return this.removableFiles.recoverableProjects()
  }

  /** Every project directory that holds no document, whether or not a copy in it can be restored. */
  idsWithoutDocument(): Promise<string[]> {
    return this.removableFiles.idsWithoutDocument()
  }

  /** Removes the named assets from the shared pool, and no file of any project. */
  removeAssets(contentHashes: readonly string[]): Promise<void> {
    return this.removableFiles.removeAssets(contentHashes)
  }
}

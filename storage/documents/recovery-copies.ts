import { decodeDocument } from '../../core'
import type { CodecOptions, DecodeFailure, Project } from '../../core'
import type { DirectoryPort } from '../fs/directory-port'
import {
  AUTOSAVE_DIRECTORY,
  SESSION_START_FILE,
  snapshotTimestampOf,
} from '../snapshots/snapshot-store'
import { recoveredTimestampOf } from '../snapshots/recovered-copy'
import { BACKUP_DIRECTORY, BACKUP_KINDS, sha256Hex } from './document-backups'
import type { BackupKind } from './document-backups'

export type RecoveryCopyKind =
  | 'rolling-snapshot'
  | 'session-start'
  | 'recovered-copy'
  | BackupKind
  | 'other'

export type RecoveryCopyVerdict =
  | { readonly opens: true }
  | { readonly opens: false; readonly reason: DecodeFailure['kind'] | 'unreadable' }

export interface RecoveryCopy {
  /**
   * Relative to the project directory, for example `.house-autosave/snapshot-1764000000000.json`.
   */
  readonly path: string
  readonly kind: RecoveryCopyKind
  /**
   * ISO 8601. The name's timestamp for a rolling snapshot or a recovered copy; else `modifiedAt`,
   * which also stands in when the name's time is no valid date (20 or more digits, for example).
   * Undefined when unknown.
   */
  readonly keptAt: string | undefined
  /** SHA-256 hex of the bytes; '' when the read rejected. */
  readonly digest: string
  readonly verdict: RecoveryCopyVerdict
}

const LEGACY_PRE_MIGRATION_PREFIX = 'pre-migration-v'

/** The kind a file in the backup directory is named for, or other. */
function backupKindOf(name: string): RecoveryCopyKind {
  return BACKUP_KINDS.find((kind) => name.startsWith(`${kind}-v`)) ?? 'other'
}

/** The kind a file in the autosave directory is named for, or other. */
function autosaveKindOf(name: string): RecoveryCopyKind {
  if (snapshotTimestampOf(name) !== undefined) return 'rolling-snapshot'
  if (recoveredTimestampOf(name) !== undefined) return 'recovered-copy'
  if (name === SESSION_START_FILE) return 'session-start'
  return name.startsWith(LEGACY_PRE_MIGRATION_PREFIX) ? 'pre-migration' : 'other'
}

/** A rolling snapshot or a recovered copy carries its time in its name; no other kind does. */
function timeInNameOf(kind: RecoveryCopyKind, name: string): number | undefined {
  if (kind === 'rolling-snapshot') return snapshotTimestampOf(name)
  return kind === 'recovered-copy' ? recoveredTimestampOf(name) : undefined
}

async function keptAtOf(
  directory: DirectoryPort,
  path: string,
  timeInName: number | undefined,
): Promise<string | undefined> {
  const fromName = timeInName === undefined ? undefined : new Date(timeInName)
  return fromName !== undefined && !Number.isNaN(fromName.getTime())
    ? fromName.toISOString()
    : directory.modifiedAt(path)
}

/** What checking one copy found: the digest of its bytes and whether it opens. */
interface CopyCheck {
  readonly digest: string
  readonly verdict: RecoveryCopyVerdict
}

const UNREADABLE: CopyCheck = {
  digest: '',
  verdict: { opens: false, reason: 'unreadable' },
}

/** Every copy is hashed, one that does not open too, so the digest names the bytes either way. */
async function checkBytes(
  bytes: Uint8Array,
  options: CodecOptions | undefined,
): Promise<CopyCheck> {
  const result = decodeDocument(bytes, options)
  return {
    digest: await sha256Hex(bytes),
    verdict: result.ok ? { opens: true } : { opens: false, reason: result.failure.kind },
  }
}

/**
 * The digest and verdict of a file; undefined for a missing or empty file, which is no copy. A
 * read that rejects gives the unreadable verdict, so one bad file does not hide the rest.
 */
async function checkFile(
  directory: DirectoryPort,
  path: string,
  options: CodecOptions | undefined,
): Promise<CopyCheck | undefined> {
  let bytes: Uint8Array | undefined
  try {
    bytes = await directory.readFile(path)
  } catch {
    return UNREADABLE
  }
  return bytes?.length ? checkBytes(bytes, options) : undefined
}

/** A directory that holds recovery copies and how its file names give their kinds. */
interface CopyFolder {
  readonly folder: string
  readonly kindOf: (name: string) => RecoveryCopyKind
}

async function copiesIn(
  directory: DirectoryPort,
  { folder, kindOf }: CopyFolder,
  options: CodecOptions | undefined,
): Promise<RecoveryCopy[]> {
  const copies: RecoveryCopy[] = []
  for (const name of await directory.list(folder)) {
    const path = `${folder}/${name}`
    const checked = await checkFile(directory, path, options)
    if (checked !== undefined) {
      const kind = kindOf(name)
      copies.push({
        path,
        kind,
        keptAt: await keptAtOf(directory, path, timeInNameOf(kind, name)),
        ...checked,
      })
    }
  }
  return copies
}

function timeOf(copy: RecoveryCopy): number {
  return copy.keptAt === undefined ? Number.NEGATIVE_INFINITY : Date.parse(copy.keptAt)
}

/** On an equal time the autosave folder comes first, so its copy is the one kept among repeats. */
function folderRankOf(copy: RecoveryCopy): number {
  return copy.path.startsWith(`${AUTOSAVE_DIRECTORY}/`) ? 0 : 1
}

function newestFirst(left: RecoveryCopy, right: RecoveryCopy): number {
  const byTime = timeOf(right) - timeOf(left)
  if (byTime !== 0 && !Number.isNaN(byTime)) return byTime
  const byFolder = folderRankOf(left) - folderRankOf(right)
  if (byFolder !== 0) return byFolder
  return left.path < right.path ? -1 : 1
}

/** Keeps the first copy of each digest; an unreadable copy has no digest to repeat. */
function withoutRepeatedBytes(sorted: RecoveryCopy[]): RecoveryCopy[] {
  const seen = new Set<string>()
  return sorted.filter((copy) => {
    if (copy.digest === UNREADABLE.digest) return true
    if (seen.has(copy.digest)) return false
    seen.add(copy.digest)
    return true
  })
}

/**
 * Every backup and recovery copy under the project directory, newest first. An empty file is what
 * a stopped write leaves, so it is not listed. Copies with the same bytes are listed once, as the
 * newest, and the autosave copy wins a tie; an unreadable copy is never merged with another. Each
 * copy is decoded in memory with `options`, so an older copy migrates there and is judged as the
 * store would open it. Writes nothing, not even a pre-migration backup.
 */
export async function listRecoveryCopies(
  directory: DirectoryPort,
  options?: CodecOptions,
): Promise<RecoveryCopy[]> {
  const copies = [
    ...(await copiesIn(directory, { folder: AUTOSAVE_DIRECTORY, kindOf: autosaveKindOf }, options)),
    ...(await copiesIn(directory, { folder: BACKUP_DIRECTORY, kindOf: backupKindOf }, options)),
  ]
  return withoutRepeatedBytes(copies.sort(newestFirst))
}

/** A recovery copy as the list showed it: where it is and the digest of the bytes then. */
export interface ChosenRecoveryCopy {
  readonly path: string
  readonly digest: string
}

export type RecoveryCopyRead =
  | {
      readonly ok: true
      readonly project: Project
      /** True when floors of the copy shared an id, so that a floor of `project` has a new one. */
      readonly floorIdsReplaced: boolean
    }
  | { readonly ok: false; readonly reason: 'changed' | 'does-not-open' }

const RECOVERY_COPY_FOLDERS: readonly string[] = [AUTOSAVE_DIRECTORY, BACKUP_DIRECTORY]

/** A file directly inside a recovery folder; any other path could name the project's own files. */
function isRecoveryCopyPath(path: string): boolean {
  const [folder, name, ...deeper] = path.split('/')
  return (
    RECOVERY_COPY_FOLDERS.includes(folder!) &&
    name !== undefined &&
    deeper.length === 0 &&
    !['', '.', '..'].includes(name)
  )
}

/**
 * The project in a listed recovery copy, decoded in memory with `options`; writes nothing. A copy
 * whose path is no recovery copy, or whose bytes are gone, empty, or no longer the listed digest,
 * is `changed`, so the caller never opens bytes it did not show. A read that rejects makes the
 * call reject too, where the listing turns the same failure into an unreadable copy.
 */
export async function readRecoveryCopy(
  directory: DirectoryPort,
  chosen: ChosenRecoveryCopy,
  options?: CodecOptions,
): Promise<RecoveryCopyRead> {
  const bytes = isRecoveryCopyPath(chosen.path) ? await directory.readFile(chosen.path) : undefined
  if (!bytes?.length || (await sha256Hex(bytes)) !== chosen.digest) {
    return { ok: false, reason: 'changed' }
  }
  const result = decodeDocument(bytes, options)
  if (!result.ok) {
    return { ok: false, reason: 'does-not-open' }
  }
  const { project, floorIdsReplaced } = result.value
  return { ok: true, project, floorIdsReplaced }
}

import type { DecodeFailure } from '../../core'
import type { DirectoryPort } from '../fs/directory-port'
import { AUTOSAVE_DIRECTORY, snapshotTimestampOf } from '../snapshots/snapshot-store'
import { recoveredTimestampOf } from '../snapshots/recovered-copy'
import { BACKUP_DIRECTORY, BACKUP_KINDS } from './document-backups'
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
  /** Relative to the project directory, for example `.house-autosave/snapshot-1764000000000.json`. */
  readonly path: string
  readonly kind: RecoveryCopyKind
  /** ISO 8601. The name's timestamp for a rolling snapshot or a recovered copy; else `modifiedAt`. Undefined when unknown. */
  readonly keptAt: string | undefined
  /** SHA-256 hex of the bytes; '' when the read rejected. */
  readonly digest: string
  readonly verdict: RecoveryCopyVerdict
}

const SESSION_START_FILE = 'session-start.json'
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

async function keptAtOf(
  directory: DirectoryPort,
  name: string,
  path: string,
): Promise<string | undefined> {
  const named = snapshotTimestampOf(name) ?? recoveredTimestampOf(name)
  const fromName = named === undefined ? undefined : new Date(named)
  return fromName !== undefined && !Number.isNaN(fromName.getTime())
    ? fromName.toISOString()
    : directory.modifiedAt(path)
}

async function copiesIn(
  directory: DirectoryPort,
  folder: string,
  kindOf: (name: string) => RecoveryCopyKind,
): Promise<RecoveryCopy[]> {
  const copies: RecoveryCopy[] = []
  for (const name of await directory.list(folder)) {
    const path = `${folder}/${name}`
    if ((await directory.readFile(path))?.length) {
      copies.push({
        path,
        kind: kindOf(name),
        keptAt: await keptAtOf(directory, name, path),
        digest: '',
        verdict: { opens: false, reason: 'unreadable' },
      })
    }
  }
  return copies
}

function timeOf(copy: RecoveryCopy): number {
  return copy.keptAt === undefined ? Number.NEGATIVE_INFINITY : Date.parse(copy.keptAt)
}

function newestFirst(left: RecoveryCopy, right: RecoveryCopy): number {
  const byTime = timeOf(right) - timeOf(left)
  if (byTime !== 0 && !Number.isNaN(byTime)) return byTime
  return left.path < right.path ? -1 : 1
}

/**
 * Every backup and recovery copy under the project directory, newest first. An empty file is what
 * a stopped write leaves, so it is not listed. Writes nothing.
 */
export async function listRecoveryCopies(directory: DirectoryPort): Promise<RecoveryCopy[]> {
  const copies = [
    ...(await copiesIn(directory, AUTOSAVE_DIRECTORY, autosaveKindOf)),
    ...(await copiesIn(directory, BACKUP_DIRECTORY, backupKindOf)),
  ]
  return copies.sort(newestFirst)
}

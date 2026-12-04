import { decodeDocument } from '../../core'
import { storedVersionOf, writeBackup } from '../documents/document-backups'
import type { DirectoryPort } from '../fs/directory-port'

const RECOVERED_PREFIX = 'recovered-'
const RECOVERED_SUFFIX = '.json'
const RECOVERED_NAME = new RegExp(`^${RECOVERED_PREFIX}(\\d+)\\${RECOVERED_SUFFIX}$`)

interface TimestampedSnapshot {
  path: string
  timestamp: number
}

interface RecoveredCopy {
  timestamp: number
  bytes: Uint8Array
}

/** The timestamp in a name of the form `recovered-<digits>.json`, or undefined for any other. */
export function recoveredTimestampOf(name: string): number | undefined {
  const digits = RECOVERED_NAME.exec(name)?.[1]
  return digits === undefined ? undefined : Number(digits)
}

/**
 * The newest recovered copy that is not empty, or undefined when there is none. An empty file is
 * what a stopped write leaves, so it does not count as a copy.
 */
export async function readNewestRecoveredCopy(
  directory: DirectoryPort,
  autosaveDirectory: string,
): Promise<RecoveredCopy | undefined> {
  const names = await directory.list(autosaveDirectory)
  const newestFirst = names
    .filter(isRecoveredCopyName)
    .sort((left, right) => recoveredTimestampOf(right)! - recoveredTimestampOf(left)!)
  for (const name of newestFirst) {
    const bytes = await directory.readFile(`${autosaveDirectory}/${name}`)
    if (bytes?.length) {
      return { timestamp: recoveredTimestampOf(name)!, bytes }
    }
  }
  return undefined
}

/** Every recovered copy that is not empty, newest first. A read that rejects rejects the call. */
export async function readRecoveredCopiesNewestFirst(
  directory: DirectoryPort,
  autosaveDirectory: string,
): Promise<RecoveredCopy[]> {
  const names = await directory.list(autosaveDirectory)
  const newestFirst = names
    .filter(isRecoveredCopyName)
    .sort((left, right) => recoveredTimestampOf(right)! - recoveredTimestampOf(left)!)
  const copies: RecoveredCopy[] = []
  for (const name of newestFirst) {
    const bytes = await directory.readFile(`${autosaveDirectory}/${name}`)
    if (bytes?.length) {
      copies.push({ timestamp: recoveredTimestampOf(name)!, bytes })
    }
  }
  return copies
}

/**
 * Removes the newest recovered copy, the one the answer was given for. Every earlier copy moves to
 * the backups first, so a fault there rejects and keeps both that copy and the newest one.
 */
export async function removeAnsweredRecoveredCopy(
  directory: DirectoryPort,
  autosaveDirectory: string,
): Promise<void> {
  const answered = await readNewestRecoveredCopy(directory, autosaveDirectory)
  const answeredName = answered === undefined ? undefined : recoveredNameOf(answered.timestamp)
  await moveOtherRecoveredCopiesToBackups(directory, autosaveDirectory, answeredName)
  if (answeredName !== undefined) {
    await directory.removeFile(`${autosaveDirectory}/${answeredName}`)
  }
}

function recoveredNameOf(timestamp: number): string {
  return `${RECOVERED_PREFIX}${timestamp}${RECOVERED_SUFFIX}`
}

export function isRecoveredCopyName(name: string): boolean {
  return recoveredTimestampOf(name) !== undefined
}

/**
 * Copies the snapshot's bytes, as stored, to a recovered copy that carries the same timestamp.
 * Writes nothing when a non-empty recovered copy with that timestamp is already there. A write
 * that fails takes its leftover file with it. Every other recovered copy, a higher timestamp
 * included, moves to the backups after the write, or, when nothing is written, behind the copy
 * already there, so a move that failed is retried.
 */
export async function writeRecoveredCopy(
  directory: DirectoryPort,
  autosaveDirectory: string,
  snapshot: TimestampedSnapshot,
): Promise<void> {
  const name = recoveredNameOf(snapshot.timestamp)
  const path = `${autosaveDirectory}/${name}`
  const alreadyThere = await directory.readFile(path)
  if (alreadyThere?.length) {
    await moveOtherRecoveredCopiesToBackups(directory, autosaveDirectory, name)
    return
  }
  const bytes = await directory.readFile(snapshot.path)
  if (bytes !== undefined) {
    await writeOrRemove(directory, path, bytes)
    await moveOtherRecoveredCopiesToBackups(directory, autosaveDirectory, name)
  }
}

/**
 * Each backup is written before its copy is removed, so a fault leaves the bytes in two places
 * and never in none. An empty file holds nothing to back up, so it stays.
 */
async function moveOtherRecoveredCopiesToBackups(
  directory: DirectoryPort,
  autosaveDirectory: string,
  keptName: string | undefined,
): Promise<void> {
  const names = await directory.list(autosaveDirectory)
  for (const name of names.filter(isRecoveredCopyName).filter((other) => other !== keptName)) {
    const path = `${autosaveDirectory}/${name}`
    const bytes = await directory.readFile(path)
    if (bytes?.length) {
      const version = storedVersionOf(decodeDocument(bytes))
      await writeBackup(directory, 'earlier-recovered-copy', { version, bytes })
      await directory.removeFile(path)
    }
  }
}

async function writeOrRemove(
  directory: DirectoryPort,
  path: string,
  bytes: Uint8Array,
): Promise<void> {
  try {
    await directory.writeFile(path, bytes)
  } catch (error) {
    // The caller needs the write error, so a removal that also fails is dropped.
    await directory.removeFile(path).catch(() => undefined)
    throw error
  }
}

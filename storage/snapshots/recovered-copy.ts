import type { DirectoryPort } from '../fs/directory-port'

const RECOVERED_PREFIX = 'recovered-'
const RECOVERED_SUFFIX = '.json'
const RECOVERED_NAME = new RegExp(`^${RECOVERED_PREFIX}(\\d+)\\${RECOVERED_SUFFIX}$`)

interface TimestampedSnapshot {
  path: string
  timestamp: number
}

/** The timestamp in a name of the form `recovered-<digits>.json`, or undefined for any other. */
export function recoveredTimestampOf(name: string): number | undefined {
  const digits = RECOVERED_NAME.exec(name)?.[1]
  return digits === undefined ? undefined : Number(digits)
}

/**
 * Copies the snapshot's bytes, as stored, to a recovered copy that carries the same timestamp.
 * Writes nothing when a recovered copy at least as new is already there. A write that fails
 * takes its leftover file with it.
 */
export async function writeRecoveredCopy(
  directory: DirectoryPort,
  autosaveDirectory: string,
  snapshot: TimestampedSnapshot,
): Promise<void> {
  if (await hasCopyAsNewAs(directory, autosaveDirectory, snapshot.timestamp)) {
    return
  }
  const bytes = await directory.readFile(snapshot.path)
  if (bytes !== undefined) {
    await writeOrRemove(
      directory,
      `${autosaveDirectory}/${RECOVERED_PREFIX}${snapshot.timestamp}${RECOVERED_SUFFIX}`,
      bytes,
    )
  }
}

/** An empty file is what a stopped write leaves, so it does not count as a copy. */
async function hasCopyAsNewAs(
  directory: DirectoryPort,
  autosaveDirectory: string,
  timestamp: number,
): Promise<boolean> {
  const names = await directory.list(autosaveDirectory)
  for (const name of names) {
    if ((recoveredTimestampOf(name) ?? -Infinity) >= timestamp) {
      const bytes = await directory.readFile(`${autosaveDirectory}/${name}`)
      if (bytes?.length) {
        return true
      }
    }
  }
  return false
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

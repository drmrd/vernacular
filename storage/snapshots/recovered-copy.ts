import type { DirectoryPort } from '../fs/directory-port'

const RECOVERED_PREFIX = 'recovered-'
const RECOVERED_SUFFIX = '.json'

interface TimestampedSnapshot {
  path: string
  timestamp: number
}

/** The timestamp in a name of the form `recovered-<finite ms>.json`, or undefined for any other. */
export function recoveredTimestampOf(name: string): number | undefined {
  if (!name.startsWith(RECOVERED_PREFIX) || !name.endsWith(RECOVERED_SUFFIX)) {
    return undefined
  }
  const timestamp = Number(name.slice(RECOVERED_PREFIX.length, -RECOVERED_SUFFIX.length))
  return Number.isFinite(timestamp) ? timestamp : undefined
}

/**
 * Copies the snapshot's bytes, as stored, to a recovered copy that carries the same timestamp.
 * Writes nothing when a recovered copy at least as new is already there.
 */
export async function writeRecoveredCopy(
  directory: DirectoryPort,
  autosaveDirectory: string,
  snapshot: TimestampedSnapshot,
): Promise<void> {
  const names = await directory.list(autosaveDirectory)
  if (names.some((name) => (recoveredTimestampOf(name) ?? -Infinity) >= snapshot.timestamp)) {
    return
  }
  const bytes = await directory.readFile(snapshot.path)
  if (bytes !== undefined) {
    await directory.writeFile(
      `${autosaveDirectory}/${RECOVERED_PREFIX}${snapshot.timestamp}${RECOVERED_SUFFIX}`,
      bytes,
    )
  }
}

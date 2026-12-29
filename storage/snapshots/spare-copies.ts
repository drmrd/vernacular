import type { DirectoryPort } from '../fs/directory-port'
import { recoveredTimestampOf } from './recovered-copy'

export interface AutosaveFiles {
  /** Every name in the autosave directory. */
  names: readonly string[]
  /** The names that a prune would remove. */
  prunable: readonly string[]
  newest: { name: string; timestamp: number } | undefined
  lastWritten: string | undefined
}

/**
 * Removes every prunable file except the last written snapshot and the newest one. The newest goes
 * too when a recovered copy repeats it, because a start and a Restore read that copy first. A read
 * or a removal that fails does not stop the rest; the first error rejects at the end.
 */
export async function removeSpareCopies(
  directory: DirectoryPort,
  autosaveDirectory: string,
  files: AutosaveFiles,
): Promise<void> {
  const [comparison] = await Promise.allSettled([
    isNewestRepeated(directory, autosaveDirectory, files),
  ])
  const kept = [files.lastWritten]
  if (comparison.status === 'rejected' || !comparison.value) kept.push(files.newest?.name)
  const removals = await Promise.allSettled(
    files.prunable
      .filter((name) => !kept.includes(name))
      .map((name) => directory.removeFile(`${autosaveDirectory}/${name}`)),
  )
  const failure = [comparison, ...removals].find((step) => step.status === 'rejected')
  if (failure !== undefined) throw failure.reason
}

/** Whether a recovered copy with the time of the newest snapshot holds the same bytes. */
async function isNewestRepeated(
  directory: DirectoryPort,
  autosaveDirectory: string,
  { names, newest }: AutosaveFiles,
): Promise<boolean> {
  if (newest === undefined) return false
  const recoveredName = names.find((name) => recoveredTimestampOf(name) === newest.timestamp)
  if (recoveredName === undefined) return false
  const snapshot = await directory.readFile(`${autosaveDirectory}/${newest.name}`)
  const recovered = await directory.readFile(`${autosaveDirectory}/${recoveredName}`)
  return holdsSameBytes(snapshot, recovered)
}

function holdsSameBytes(first: Uint8Array | undefined, second: Uint8Array | undefined): boolean {
  if (!first?.length || first.length !== second?.length) return false
  return first.every((byte, index) => byte === second[index])
}

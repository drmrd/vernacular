import { BACKUP_DIRECTORY } from '../documents/document-backups'
import { AUTOSAVE_DIRECTORY } from '../snapshots/snapshot-store'

/** The directories of a project that hold its backups and its recovery snapshots. */
export const SIDECAR_DIRECTORIES: readonly string[] = [BACKUP_DIRECTORY, AUTOSAVE_DIRECTORY]

/** Whether the path lies in a sidecar directory (the backups or the recovery snapshots). */
export function isSidecarPath(path: string): boolean {
  return SIDECAR_DIRECTORIES.some((directory) => path.startsWith(`${directory}/`))
}

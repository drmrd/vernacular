import type { ProjectFiles } from '../project-files/project-files'
import type { ProjectIndex } from '../project-index/project-index'
import { hasSwitchedToMemory } from '../project-index/with-memory-fallback'

/** Whether a start of this browser has ever worked on the origin private file system. */
export type FileSystemUse = 'used' | 'never-used'

const FILE_SYSTEM_USE_KEY = 'vernacular.fileSystemUse'

/** The mark of this browser; undefined when there is none or the storage refuses. Never throws. */
export function readFileSystemUse(): FileSystemUse | undefined {
  try {
    const stored = localStorage.getItem(FILE_SYSTEM_USE_KEY)
    return stored === 'used' || stored === 'never-used' ? stored : undefined
  } catch {
    return undefined
  }
}

/**
 * Leaves the mark of this browser. Where the storage refuses the new mark, the old one is removed,
 * since no mark is safer than a wrong one. Never throws.
 */
export function noteFileSystemUse(use: FileSystemUse): void {
  try {
    localStorage.setItem(FILE_SYSTEM_USE_KEY, use)
  } catch {
    removeFileSystemUse()
  }
}

function removeFileSystemUse(): void {
  try {
    localStorage.removeItem(FILE_SYSTEM_USE_KEY)
  } catch {
    // A storage that refuses everything gives no mark to a later start either.
  }
}

/**
 * Whether the file system may hold projects that this start cannot reach. Asked after a failed
 * probe; `stored` is what IndexedDB holds. Some browsers refuse the file system at every start, so
 * the failure alone is no sign of projects there (ADR-0318). Never rejects.
 */
export async function fileSystemMayHoldProjects(
  stored: Pick<ProjectFiles, 'ids'>,
  index: ProjectIndex,
): Promise<boolean> {
  const use = readFileSystemUse()
  if (use !== undefined) {
    return use === 'used'
  }
  const namesUnlisted = await namesUnlistedProject(stored, index)
  // Another tab can start on the file system during that wait, and its mark must stay.
  if (readFileSystemUse() === 'used') {
    return true
  }
  if (namesUnlisted === false) {
    // A delete that fails halfway on a browser that never opens the file system leaves a record
    // like that of a project there. The mark keeps later starts from reading it so.
    noteFileSystemUse('never-used')
  }
  return namesUnlisted ?? true
}

/**
 * Whether the index names a workspace project that `stored` does not list; undefined when the
 * index or the list cannot be read.
 */
async function namesUnlistedProject(
  stored: Pick<ProjectFiles, 'ids'>,
  index: ProjectIndex,
): Promise<boolean | undefined> {
  try {
    const [records, ids] = await Promise.all([index.all(), stored.ids()])
    if (hasSwitchedToMemory(index)) {
      return undefined
    }
    return records.some(({ id, location }) => location.kind === 'workspace' && !ids.includes(id))
  } catch {
    return undefined
  }
}

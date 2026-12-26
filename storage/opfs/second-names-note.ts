import type { SecondNames } from '../fs/second-names-directory'

const SECOND_NAMES_KEY = 'vernacular.secondNames'

/** The id that older builds gave every project, so the one id that both stores can hold. */
const SHARED_ID = 'current'

/**
 * Leaves the second names of the projects of IndexedDB for a start that cannot reach the file
 * system. The old note goes first: where the storage refuses the new one, no note is safer than a
 * wrong one. Never throws.
 */
export function noteSecondNames(names: SecondNames): void {
  try {
    localStorage.removeItem(SECOND_NAMES_KEY)
    localStorage.setItem(SECOND_NAMES_KEY, JSON.stringify(names))
  } catch {
    // A start that finds no note refuses the deletes that could take the wrong project.
  }
}

/** The noted second names; undefined when there is no note or it cannot be read. Never throws. */
export function readSecondNames(): SecondNames | undefined {
  try {
    const note: unknown = JSON.parse(localStorage.getItem(SECOND_NAMES_KEY) ?? '')
    return isSecondNames(note) ? note : undefined
  } catch {
    return undefined
  }
}

function isSecondNames(note: unknown): note is SecondNames {
  return (
    typeof note === 'object' &&
    note !== null &&
    !Array.isArray(note) &&
    Object.values(note).every((name) => typeof name === 'string')
  )
}

/** The ids that mean a project of the file system by the note, or may mean one without a note. */
export function idsOfFileSystem(names: SecondNames | undefined): readonly string[] {
  return names === undefined ? [SHARED_ID] : Object.keys(names)
}

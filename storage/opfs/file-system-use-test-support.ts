/**
 * Test support: the mark of this browser that says whether it has used the file system, for the
 * tests outside storage/, where the lint rule keeps localStorage out.
 */

export const FILE_SYSTEM_USE_KEY = 'vernacular.fileSystemUse'

export function plantFileSystemUse(use: 'used' | 'never-used'): void {
  localStorage.setItem(FILE_SYSTEM_USE_KEY, use)
}

/** The text of the mark as it is stored; undefined when there is none. */
export function storedFileSystemUse(): string | undefined {
  return localStorage.getItem(FILE_SYSTEM_USE_KEY) ?? undefined
}

export function clearFileSystemUse(): void {
  localStorage.removeItem(FILE_SYSTEM_USE_KEY)
}

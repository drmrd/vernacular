/**
 * Test support: what a browser keeps between starts beside its stores, for the tests outside
 * storage/, where the lint rule keeps localStorage out. Only the mark of the file system is named
 * here. Every other key is whatever the application keeps, so a test does not depend on its name.
 */

import { vi } from 'vitest'
import { FILE_SYSTEM_USE_KEY } from './opfs/file-system-use-test-support'

/** A browser that the application has never started in. */
export function clearBrowserNotes(): void {
  localStorage.clear()
}

function otherKeys(): string[] {
  return Object.keys(localStorage).filter((key) => key !== FILE_SYSTEM_USE_KEY)
}

/** Every note but the mark of the file system is gone. */
export function loseNotesBesideTheMark(): void {
  for (const key of otherKeys()) localStorage.removeItem(key)
}

/** Every note but the mark of the file system holds `text`, which the application never wrote. */
export function garbleNotesBesideTheMark(text: string): void {
  for (const key of otherKeys()) localStorage.setItem(key, text)
}

/** From now on the storage refuses to write any note but the mark of the file system. */
export function refuseNoteWritesBesideTheMark(): void {
  const write = Storage.prototype.setItem
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
    if (key !== FILE_SYSTEM_USE_KEY) {
      throw new DOMException('the storage is full', 'QuotaExceededError')
    }
    write.call(this, key, value)
  })
}

/** From now on the storage refuses to read any note but the mark of the file system. */
export function refuseNoteReadsBesideTheMark(): void {
  const read = Storage.prototype.getItem
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(function (this: Storage, key) {
    if (key === FILE_SYSTEM_USE_KEY) return read.call(this, key)
    throw new DOMException('the storage refuses', 'SecurityError')
  })
}

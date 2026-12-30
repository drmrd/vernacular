import type { Page } from '@playwright/test'

// Test support for the journeys on a nearly full storage: a storage that counts its room in the
// origin private file system of the page, and a look at the files that a project has there.

const PLAN_FILE = 'vernacular.json'

// The room that is left in bytes, and the names of the files that found none. Both live in the
// session storage of the tab, so they outlive a reload.
const FREE_BYTES = 'e2e-free-bytes'
const REFUSED_WRITES = 'e2e-refused-writes'
const ROOM_KEYS = { free: FREE_BYTES, refused: REFUSED_WRITES }

// Runs in the page before the application. A write needs room for the whole new file while the old
// one is still there, as in a browser that writes to a separate file first. A removal gives the
// room of the file back. Until `leaveRoomFor` sets a limit, every write fits.
function countTheRoom(keys: typeof ROOM_KEYS): void {
  const free = (): number => Number(sessionStorage.getItem(keys.free) ?? Number.POSITIVE_INFINITY)
  const take = (bytes: number): void => {
    if (Number.isFinite(free())) sessionStorage.setItem(keys.free, String(free() - bytes))
  }
  const { createWritable } = FileSystemFileHandle.prototype
  FileSystemFileHandle.prototype.createWritable = async function (options) {
    const { name } = this
    const before = (await this.getFile()).size
    const writable = await createWritable.call(this, options)
    const write = writable.write.bind(writable)
    writable.write = async (bytes) => {
      const { byteLength } = bytes as Uint8Array
      if (byteLength > free()) {
        const refused = sessionStorage.getItem(keys.refused)
        sessionStorage.setItem(keys.refused, refused === null ? name : `${refused} ${name}`)
        await writable.abort()
        throw new DOMException('The storage is full.', 'QuotaExceededError')
      }
      await write(bytes)
      take(byteLength - before)
    }
    return writable
  }
  const { removeEntry } = FileSystemDirectoryHandle.prototype
  FileSystemDirectoryHandle.prototype.removeEntry = async function (name, options) {
    const file = await this.getFileHandle(name).catch(() => undefined)
    const size = file === undefined ? 0 : (await file.getFile()).size
    await removeEntry.call(this, name, options)
    take(-size)
  }
}

// Gives the page a storage that counts its room, from its next load on.
export async function letTheStorageCountItsRoom(page: Page): Promise<void> {
  await page.addInitScript(countTheRoom, ROOM_KEYS)
}

// Leaves free room for the given number of plan files, each as large as the plan file that the
// project has now.
export async function leaveRoomFor(page: Page, id: string, planFiles: number): Promise<void> {
  const size = new TextEncoder().encode(await storedPlanFile(page, id)).byteLength
  await page.evaluate(({ key, free }) => sessionStorage.setItem(key, free), {
    key: FREE_BYTES,
    free: String(Math.floor(size * planFiles)),
  })
}

// How many writes of the plan file found no room so far.
export async function refusedPlanFileWrites(page: Page): Promise<number> {
  const refused = await page.evaluate((key) => sessionStorage.getItem(key), REFUSED_WRITES)
  return (refused ?? '').split(' ').filter((name) => name === PLAN_FILE).length
}

// Every file directly in a folder of a project, its text keyed by its name. A folder that is not
// there holds none. The folder of the project itself has the empty name.
export async function storedFiles(
  page: Page,
  id: string,
  folder = '',
): Promise<Record<string, string>> {
  return page.evaluate(
    async (segments) => {
      const files: Record<string, string> = {}
      try {
        let directory = await navigator.storage.getDirectory()
        for (const segment of segments) directory = await directory.getDirectoryHandle(segment)
        for await (const entry of directory.values()) {
          if (entry.kind === 'file') files[entry.name] = await (await entry.getFile()).text()
        }
      } catch (error) {
        if (!(error instanceof DOMException && error.name === 'NotFoundError')) throw error
      }
      return files
    },
    folder === '' ? [id] : [id, folder],
  )
}

export async function storedPlanFile(page: Page, id: string): Promise<string> {
  const text = (await storedFiles(page, id))[PLAN_FILE]
  if (text === undefined) throw new Error(`the project ${id} has no stored plan file`)
  return text
}

// Writes a file into a folder of a project, as an earlier build or a crash can leave it there.
export async function plantFile(
  page: Page,
  path: { id: string; folder: string; name: string },
  text: string,
): Promise<void> {
  await page.evaluate(
    async ({ id, folder, name, content }) => {
      const root = await navigator.storage.getDirectory()
      const project = await root.getDirectoryHandle(id)
      const directory = await project.getDirectoryHandle(folder, { create: true })
      const file = await directory.getFileHandle(name, { create: true })
      const writable = await file.createWritable()
      await writable.write(new TextEncoder().encode(content))
      await writable.close()
    },
    { ...path, content: text },
  )
}

import { CURRENT_SCHEMA_VERSION, decodeDocument } from '../../core'
import { backupNameOf, backupsOf } from '../../storage/documents/document-store-test-kit'
import { currentBytes } from '../../tests/storage/conformance/conformance-documents'
import {
  AUTOSAVE_PATH,
  RECOVERED_PREFIX,
  autosaveNames,
  openProject,
  writeReadableCopy,
} from '../handle/handle-refused-snapshots-test-kit'
import { DOCUMENT_FILE, createTestPorts, placeDocument } from '../handle/handle-test-kit'
import type { TestPorts } from '../handle/handle-test-kit'
import { limitRoom } from '../handle/limited-room-test-kit'
import { renameAndSave } from '../handle/recovery-copy-test-kit'
import { PROJECT_ID } from './restore-snapshot-test-kit'

/** Test support: the copy of the stored plan file that a restore keeps in the backups first. */

/** What a restore that lacks room for that copy, or for the save after it, gives. */
export const REFUSED_RESTORE = {
  ok: false,
  failure: {
    kind: 'storage-unavailable',
    message:
      'The saved project could not be copied to its backups first, so nothing was replaced. The storage may be full.',
  },
}

const KIND = 'replaced-by-restore'

/** The copies of the project `a` that were kept before a restore, each with its bytes. */
export async function keptCopies(ports: TestPorts) {
  const backups = await backupsOf(ports.root)
  return backups.filter(({ name }) => name.startsWith(`${KIND}-`))
}

/** The kept copy of `bytes`, as the backup directory lists it. */
export async function copyOf(bytes: Uint8Array) {
  return { name: await backupNameOf(KIND, CURRENT_SCHEMA_VERSION, bytes), bytes }
}

/**
 * From now on each write of a kept copy first runs `before` with the count of such writes, from 1.
 * A `before` that rejects fails that write. Returns the bytes of each write tried, in order.
 */
export function onEachCopyWrite(
  ports: TestPorts,
  before: (write: number) => unknown,
): Uint8Array[] {
  const writes: Uint8Array[] = []
  const write = ports.root.writeFile.bind(ports.root)
  ports.root.writeFile = async (path, bytes) => {
    if (path.includes(`.house-backups/${KIND}`)) await before(writes.push(bytes))
    return write(path, bytes)
  }
  return writes
}

/** The bytes of the stored plan file of the project `a`. */
export async function planBytes(ports: TestPorts): Promise<Uint8Array> {
  const bytes = await ports.root.readFile(`${PROJECT_ID}/${DOCUMENT_FILE}`)
  if (bytes === undefined) throw new Error('Expected a stored plan file')
  return bytes
}

/** The name of the project that the bytes of a plan file hold. */
export function projectNameIn(bytes: Uint8Array): string {
  const decoded = decodeDocument(bytes, undefined)
  if (!decoded.ok) throw new Error(`Expected a plan file: ${JSON.stringify(decoded.failure)}`)
  return decoded.value.project.meta.name
}

/** The name of the stored project of `openWithRoomFor`. */
export const STORED_NAME = 'State at ten'

/** The names and the bytes of the recovered copies of the project `a`. */
export async function recoveredCopies(ports: TestPorts) {
  const names = await autosaveNames(ports, RECOVERED_PREFIX)
  return Promise.all(
    names.map(async (name) => ({
      name,
      bytes: await ports.root.readFile(`${AUTOSAVE_PATH}/${name}`),
    })),
  )
}

/**
 * Durable ports after a crash, and a handle that saved one edit, so that the plan file and the
 * recovered copy are left. The free room is then limited to this many plan files.
 */
export async function openWithRoomFor(planFiles: number) {
  const ports = createTestPorts({ durable: true })
  await placeDocument(ports, PROJECT_ID, currentBytes())
  await writeReadableCopy(ports)
  const handle = await openProject(ports)
  await renameAndSave(handle, STORED_NAME)
  const recovered = await recoveredCopies(ports)
  const stored = await planBytes(ports)
  limitRoom(ports, Math.floor(stored.byteLength * planFiles))
  return { ports, handle, recovered, stored }
}

import { createEmptyProject, createFloor, encodeDocument } from '../core'
import type { DirectoryPort } from '../storage'

// The recovery copies that the open-a-recovery-copy journey plants beside a stored project, as
// test support for src/e2e-storage-hook.ts. It ships only behind the same query parameter.

/** The name of the project that the planted snapshot holds. */
const SNAPSHOT_PROJECT_NAME = 'Recovery Copy House'
const HEX_RADIX = 16
const HEX_BYTE_WIDTH = 2
const MILLISECONDS_PER_DAY = 86_400_000
const NOT_JSON = new TextEncoder().encode('this is not a plan file')

async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new Uint8Array(bytes))
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(HEX_RADIX).padStart(HEX_BYTE_WIDTH, '0'))
    .join('')
}

function soundSnapshotBytes(): Uint8Array {
  const project = createEmptyProject({
    name: SNAPSHOT_PROJECT_NAME,
    units: 'imperial',
    period: 'modern',
    appVersion: '0.0.0',
  })
  return encodeDocument({ ...project, floors: [createFloor('Ground')] }, undefined).bytes
}

/**
 * Writes a sound snapshot and a backup of not-JSON bytes beside the stored project `id`. The
 * snapshot is named for a time a day ahead and the backup is dated now, so the snapshot lists
 * first however fast the planting runs.
 */
export async function plantRecoveryCopiesBeside(root: DirectoryPort, id: string): Promise<void> {
  const backupName = `unreadable-previous-v0-${await sha256Hex(NOT_JSON)}.json`
  await root.writeFile(`${id}/.house-backups/${backupName}`, NOT_JSON)
  const snapshotTime = Date.now() + MILLISECONDS_PER_DAY
  await root.writeFile(`${id}/.house-autosave/snapshot-${snapshotTime}.json`, soundSnapshotBytes())
}

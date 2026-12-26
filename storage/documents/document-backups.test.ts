// @vitest-environment node
// Pure storage logic; node aligns TextEncoder/Uint8Array realms with serialization.
import { describe, expect, it, vi } from 'vitest'
import { BACKUP_DIRECTORY, holding, notJson } from '../snapshots/snapshot-set-aside-test-kit'
import { writeBackup } from './document-backups'
import { backupNameOf } from './document-store-test-kit'

const STORED_VERSION = 8

describe('writeBackup over a backup that is already there', () => {
  it('reads no file and writes none', async () => {
    const stored = { version: STORED_VERSION, bytes: notJson() }
    const name = await backupNameOf('pre-repair', stored.version, stored.bytes)
    const path = `${BACKUP_DIRECTORY}/${name}`
    const directory = await holding({ [path]: stored.bytes })
    const read = vi.spyOn(directory, 'readFile')
    const write = vi.spyOn(directory, 'writeFile')

    await writeBackup(directory, 'pre-repair', stored)

    expect(read).not.toHaveBeenCalledWith(path)
    expect(write).not.toHaveBeenCalled()
  })
})

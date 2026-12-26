// @vitest-environment node
// Pure storage logic; node aligns TextEncoder/Uint8Array realms with serialization.
import { describe, expect, it, vi } from 'vitest'
import { writeRecoveredCopy } from './recovered-copy'
import { AUTOSAVE_DIRECTORY, holding, notJson } from './snapshot-set-aside-test-kit'

const TIMESTAMP = 3
const SNAPSHOT_PATH = `${AUTOSAVE_DIRECTORY}/snapshot-${TIMESTAMP}.json`
const COPY_PATH = `${AUTOSAVE_DIRECTORY}/recovered-${TIMESTAMP}.json`

describe('writeRecoveredCopy over a recovered copy that is already there', () => {
  it('does not read the copy and writes no file', async () => {
    const directory = await holding({ [SNAPSHOT_PATH]: notJson(), [COPY_PATH]: notJson() })
    const read = vi.spyOn(directory, 'readFile')
    const write = vi.spyOn(directory, 'writeFile')
    const snapshot = { path: SNAPSHOT_PATH, timestamp: TIMESTAMP }

    await writeRecoveredCopy(directory, AUTOSAVE_DIRECTORY, snapshot)

    expect(read).not.toHaveBeenCalledWith(COPY_PATH)
    expect(write).not.toHaveBeenCalled()
  })
})

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { currentBytes } from '../../tests/storage/conformance/conformance-documents'
import {
  AUTOSAVE_PATH,
  portsWithStoredProject,
  openProject,
} from './handle-refused-snapshots-test-kit'

const CRASH_TIME = 1764000000000

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
})
afterEach(() => {
  vi.useRealTimers()
})

describe('how old the recovered copy of an opened project is', () => {
  it('an open of a project with a crash copy gives the time of that copy', async () => {
    const ports = await portsWithStoredProject()
    await ports.root.writeFile(`${AUTOSAVE_PATH}/snapshot-${CRASH_TIME}.json`, currentBytes())

    const handle = await openProject(ports)

    expect(await handle.snapshots.restorableCopyTime()).toBe(CRASH_TIME)
  })

  it('an open of a project with no crash copy gives no time', async () => {
    const handle = await openProject(await portsWithStoredProject())

    expect(await handle.snapshots.restorableCopyTime()).toBeUndefined()
  })
})

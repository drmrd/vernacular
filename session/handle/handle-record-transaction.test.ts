import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renameProject } from '../../core'
import { holdGets, sampleRecord } from '../../storage/project-index/project-record-test-kit'
import { currentBytes } from '../../tests/storage/conformance/conformance-documents'
import { settle } from '../autosave/save-gate-test-kit'
import {
  createTestPorts,
  hideTimesOfChange,
  openOrThrow,
  placeDocument,
  recordOf,
  storedName,
  workspaceRequest,
} from './handle-test-kit'

const PROJECT_ID = 'a'
const STEP_NAME = 'Named by a step that is not committed'

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe('the record that a handle writes while a transaction of its session is open', () => {
  it("holds the name of the committed project, not the name that a step gave while the open's record waited", async () => {
    const ports = createTestPorts()
    await placeDocument(ports, PROJECT_ID, currentBytes())
    const storedAs = await storedName(ports.workspace, PROJECT_ID)
    await ports.index.put(sampleRecord({ id: PROJECT_ID, name: 'Planted' }))
    hideTimesOfChange(ports)
    const gets = holdGets(ports.index)

    const handle = await openOrThrow(ports, workspaceRequest(PROJECT_ID))
    await settle()
    expect(gets.started()).toBeGreaterThan(0)
    handle.session.beginTransaction('Rename').dispatch(renameProject(STEP_NAME))
    gets.release()

    expect(await recordOf(ports, PROJECT_ID)).toMatchObject({ name: storedAs })
  })
})

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { treeOf } from '../../storage/documents/document-store-test-kit'
import { soundProject } from '../../tests/storage/conformance/conformance-documents'
import { IN_WORKSPACE, createTestPorts, failureOf, openOrThrow } from '../handle/handle-test-kit'
import {
  UNREACHED_FAILURE,
  UNREACHED_ID,
  unreachableStore,
} from '../handle/unreachable-store-test-kit'
import { startProject } from './start'

const create = () => soundProject()

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
})
afterEach(() => {
  vi.restoreAllMocks()
})

describe('a start on which the store of the latest project did not answer', () => {
  it('asks for that project, with no new document to put under its id', async () => {
    const { silent } = await unreachableStore()

    const request = await startProject(silent, create)

    expect(request).toEqual({ id: UNREACHED_ID, location: IN_WORKSPACE })
  })

  it('asks for that project when the store cannot tell whether it holds it', async () => {
    const { silent } = await unreachableStore()
    vi.spyOn(silent.workspace, 'holdsProject').mockRejectedValue(new Error('no answer'))

    const request = await startProject(silent, create)

    expect(request).toEqual({ id: UNREACHED_ID, location: IN_WORKSPACE })
  })

  it('says why the project does not open, stores nothing, and leaves its record', async () => {
    const { silent, record } = await unreachableStore()

    const failure = await failureOf(silent, await startProject(silent, create))

    expect(failure).toEqual(UNREACHED_FAILURE)
    expect(await treeOf(silent.root)).toEqual({})
    expect(await silent.index.all()).toEqual([record])
  })

  it('opens a new project when the index holds no record', async () => {
    const ports = createTestPorts({ durable: true, mayMissProjects: true })

    const handle = await openOrThrow(ports, await startProject(ports, create))

    await handle.close()
  })
})

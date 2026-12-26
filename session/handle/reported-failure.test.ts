import { describe, expect, it } from 'vitest'
import { failingIndex } from '../../storage/project-index/project-record-test-kit'
import { IN_FOLDER, createTestPorts, workspaceRequest } from './handle-test-kit'
import type { OpenFailed, OpenRequest } from './handle-types'
import { reportedFailure } from './reported-failure'
import { UNREACHED_ID, unreachableStore } from './unreachable-store-test-kit'

const NOT_FOUND: OpenFailed = { ok: false, failure: { kind: 'not-found' } }

describe('the failure that an open reports', () => {
  it('leaves a failure other than not-found, also for a project that is not listed', async () => {
    const { silent } = await unreachableStore()
    const failed: OpenFailed = {
      ok: false,
      failure: { kind: 'did-not-open', decode: { kind: 'not-a-project' } },
    }

    const reported = await reportedFailure(silent, workspaceRequest(UNREACHED_ID), failed)

    expect(reported).toEqual(failed)
  })

  it('leaves a folder project not found, without a look at the index', async () => {
    const ports = createTestPorts({ durable: true, mayMissProjects: true, index: failingIndex() })
    const request: OpenRequest = { id: UNREACHED_ID, location: IN_FOLDER }

    const reported = await reportedFailure(ports, request, NOT_FOUND)

    expect(reported).toEqual(NOT_FOUND)
  })
})

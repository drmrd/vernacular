import { describe, expect, it } from 'vitest'
import { projectWithFloors } from '../../core/model/shared-floor-id-test-support'
import { IN_WORKSPACE, createTestPorts } from './handle-test-kit'
import { readForOpen } from './read-for-open'

describe('the read for an open of a project that the store does not hold', () => {
  it('gives the project of create and says that the store does not hold it', async () => {
    const project = projectWithFloors()

    const read = await readForOpen(createTestPorts().workspace, {
      id: 'a',
      location: IN_WORKSPACE,
      create: () => project,
    })

    expect(read).toMatchObject({ ok: true, stored: false, opened: { project } })
  })
})

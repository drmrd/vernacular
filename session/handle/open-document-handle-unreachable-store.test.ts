import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { withMemoryFallback } from '../../storage'
import { failingIndex } from '../../storage/project-index/project-record-test-kit'
import { createTestPorts, failureOf, workspaceRequest } from './handle-test-kit'
import { UNREACHED_FAILURE, UNREACHED_ID, unreachableStore } from './unreachable-store-test-kit'

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
})
afterEach(() => {
  vi.restoreAllMocks()
})

describe('an open by address while a store did not answer', () => {
  it('says that the storage of a project with a record did not answer, and frees its lock', async () => {
    const { silent } = await unreachableStore()

    const failure = await failureOf(silent, workspaceRequest(UNREACHED_ID))

    expect(failure).toEqual(UNREACHED_FAILURE)
    expect([...silent.lockRegistry]).toEqual([])
  })

  it('does not find an id that has no record', async () => {
    const { silent } = await unreachableStore()

    const failure = await failureOf(silent, workspaceRequest('never-stored'))

    expect(failure).toEqual({ kind: 'not-found' })
  })

  it('says that the storage did not answer when the index cannot be read', async () => {
    const ports = createTestPorts({
      durable: true,
      mayMissProjects: true,
      index: failingIndex(),
    })

    const failure = await failureOf(ports, workspaceRequest(UNREACHED_ID))

    expect(failure).toMatchObject({ kind: 'storage-unavailable' })
  })

  it('says that the storage did not answer when the index fell back to memory', async () => {
    const ports = createTestPorts({
      durable: true,
      mayMissProjects: true,
      index: withMemoryFallback(failingIndex()),
    })

    const failure = await failureOf(ports, workspaceRequest(UNREACHED_ID))

    expect(failure).toEqual(UNREACHED_FAILURE)
  })
})

describe('an open by address when every store answers', () => {
  it.each([
    ['an id with a record', UNREACHED_ID],
    ['an id with no record', 'never-stored'],
  ])('does not find %s whose project is not stored', async (_, id) => {
    const { first } = await unreachableStore()
    const later = createTestPorts({ durable: true, index: first.index })

    expect(await failureOf(later, workspaceRequest(id))).toEqual({ kind: 'not-found' })
  })

  it('does not blame the storage for an unstored project when the index cannot be read', async () => {
    const ports = createTestPorts({ durable: true, index: failingIndex() })

    const failure = await failureOf(ports, workspaceRequest(UNREACHED_ID))

    expect(failure).toEqual({ kind: 'not-found' })
  })
})

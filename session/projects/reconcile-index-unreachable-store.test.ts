import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  clearLegacyActiveProjectId,
  plantLegacyActiveProjectId,
  storedLegacyActiveProjectId,
} from '../../storage/active-project/legacy-active-project-id-test-kit'
import { createTestPorts, openOrThrow, workspaceRequest } from '../handle/handle-test-kit'
import {
  UNREACHED_ID,
  UNREACHED_NAME,
  unreachableStore,
} from '../handle/unreachable-store-test-kit'
import { reconcileIndex } from './reconcile-index'

beforeEach(() => {
  clearLegacyActiveProjectId()
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
})
afterEach(() => {
  vi.restoreAllMocks()
  clearLegacyActiveProjectId()
})

describe('the index at a start on which a store did not answer', () => {
  it('keeps the record of a project that it cannot list, with all that it knows', async () => {
    const { silent, record } = await unreachableStore()

    expect(await reconcileIndex(silent)).toEqual([record])

    expect(await silent.index.all()).toEqual([record])
    expect(record).toMatchObject({ name: UNREACHED_NAME, floorCount: expect.any(Number) })
  })

  it('leaves the project to open as before at the next start on which every store answers', async () => {
    const { silent, record, again } = await unreachableStore()
    await reconcileIndex(silent)
    const later = again()

    expect(await reconcileIndex(later)).toEqual([record])

    const handle = await openOrThrow(later, workspaceRequest(UNREACHED_ID))
    expect(handle.session.getProject().meta.name).toBe(UNREACHED_NAME)
    await handle.close()
  })

  it('removes the record of a project that is gone when every store answers', async () => {
    const { first } = await unreachableStore()
    const later = createTestPorts({ durable: true, index: first.index })

    expect(await reconcileIndex(later)).toEqual([])

    expect(await later.index.all()).toEqual([])
  })
})

describe('the open project of an older build, at a start on which a store did not answer', () => {
  it.each([
    ['has a record', UNREACHED_ID],
    ['has no record yet', 'from-the-older-build'],
  ])('stays remembered when it %s', async (_, rememberedId) => {
    const { silent } = await unreachableStore()
    plantLegacyActiveProjectId(rememberedId)

    await reconcileIndex(silent)

    expect(storedLegacyActiveProjectId()).toBe(rememberedId)
  })
})

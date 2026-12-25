// @vitest-environment node
// Reads .building archives; node aligns Uint8Array realms with fflate.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { documentBreakingFormatRules } from '../../tests/storage/conformance/conformance-documents'
import { placeDocument } from '../handle/handle-test-kit'
import {
  UNREACHED_FAILURE,
  UNREACHED_ID,
  unreachableStore,
} from '../handle/unreachable-store-test-kit'
import { filesOfArchive, storedBytesOf } from './card-flows-test-kit'
import { exportProject } from './export-project'

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
})
afterEach(() => {
  vi.restoreAllMocks()
})

describe('an export of a project that is not open while a store did not answer', () => {
  it('says that the storage of a project with a record did not answer', async () => {
    const { silent } = await unreachableStore()

    const result = await exportProject(silent, undefined, { id: UNREACHED_ID })

    expect(result).toEqual({
      ok: false,
      failure: { kind: 'export-failed', message: UNREACHED_FAILURE.message },
    })
  })

  it('does not find an id that has no record', async () => {
    const { silent } = await unreachableStore()

    const result = await exportProject(silent, undefined, { id: 'never-stored' })

    expect(result).toEqual({ ok: false, failure: { kind: 'not-found' } })
  })

  it('copies the stored files of a project that its store holds but that does not open', async () => {
    const { silent } = await unreachableStore()
    await placeDocument(silent, 'does-not-open', documentBreakingFormatRules())
    const [stored] = [...(await storedBytesOf(silent, ['does-not-open'])).values()]

    const result = await exportProject(silent, undefined, { id: 'does-not-open' })

    if (!result.ok || result.kind !== 'unchecked-copy')
      throw new Error('Expected an unchecked copy')
    expect(filesOfArchive(result.bytes)).toEqual(stored)
  })
})

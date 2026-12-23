import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ruleBreakingProject } from '../../tests/session/rule-breaking-document-test-support'
import { handleOf } from '../handle/handle-test-kit'
import type { DocumentHandle, HandleNotice } from '../handle/handle-types'
import { openStored } from './restore-snapshot-test-kit'
import { restoreSnapshot } from './restore-snapshot'

function noticesOf(handle: DocumentHandle): HandleNotice[] {
  const notices: HandleNotice[] = []
  handle.onNotice((notice) => notices.push(notice))
  return notices
}

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

describe('a restore of a copy that breaks rules, over a project that breaks none', () => {
  it('gives the new handle the list of the copy and one notice, and the old handle neither', async () => {
    const { handle: current } = await openStored()
    const noticesOfCurrent = noticesOf(current)
    await current.snapshots.writeSnapshot(ruleBreakingProject())

    const restored = handleOf(await restoreSnapshot(current))

    expect(restored.ruleBreaks.map(({ rule }) => rule).sort()).toEqual([
      'opening/minimum-width',
      'opening/no-overlap',
    ])
    expect(noticesOf(restored)).toEqual(['breaks-rules'])
    expect(current.ruleBreaks).toEqual([])
    expect(noticesOfCurrent).toEqual([])
  })
})

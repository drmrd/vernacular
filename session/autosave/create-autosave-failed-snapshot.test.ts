import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { addFloor, createEmptyProject, type Project } from '../../core'
import { InMemoryProjectStore } from '../../storage'
import { createEditorSession } from '../editor-session/editor-session'
import { createAutosave } from './create-autosave'
import type { AutosaveStatus } from './create-autosave'

const PROJECT_ID = 'current'
const NOTHING_TO_REPORT = { faults: [], backedUp: false }

function emptyProject(): Project {
  return createEmptyProject({
    name: 'Test',
    units: 'metric',
    period: 'modern',
    appVersion: '0.0.0',
  })
}

/** The two ways in which a snapshot write can fail. */
const FAILURES: [string, (error: Error) => Promise<void>][] = [
  ['rejects', (error) => Promise.reject(error)],
  [
    'throws before it returns a promise',
    (error) => {
      throw error
    },
  ],
]

/**
 * An autosave over a store and snapshots that record their calls in `order`. The snapshot write
 * fails as `fail` does.
 */
function setUp(fail: (error: Error) => Promise<void>) {
  const order: string[] = []
  const statuses: AutosaveStatus[] = []
  const onReport = vi.fn()
  const session = createEditorSession(emptyProject())
  const store = new InMemoryProjectStore()
  vi.spyOn(store, 'save').mockImplementation(async () => {
    order.push('save')
    return NOTHING_TO_REPORT
  })
  const snapshots = {
    writeSnapshot: () => {
      order.push('writeSnapshot')
      return fail(new Error('the snapshot cannot be written'))
    },
    prune: async () => {
      order.push('prune')
    },
  }
  const autosave = createAutosave({
    session,
    store,
    projectId: PROJECT_ID,
    snapshots,
    onReport,
    onStatusChange: (status) => statuses.push(status),
  })
  return { session, autosave, order, statuses, onReport }
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe('a write of createAutosave whose snapshot cannot be written', () => {
  it.each(FAILURES)(
    'saves, reports once, and prunes nothing when the snapshot write %s',
    async (_name, fail) => {
      const { session, autosave, order, statuses, onReport } = setUp(fail)
      session.dispatch(addFloor('Ground'))

      await autosave.save()

      expect({ order, statuses }).toEqual({
        order: ['writeSnapshot', 'save'],
        statuses: ['pending', 'saved'],
      })
      expect(onReport.mock.calls).toEqual([[NOTHING_TO_REPORT]])
      autosave.dispose()
    },
  )
})

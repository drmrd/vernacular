import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { addFloor, createEmptyProject, type Project } from '../../core'
import { InMemoryProjectStore } from '../../storage'
import { createEditorSession } from '../editor-session/editor-session'
import { createAutosave } from './create-autosave'
import type { AutosaveConfig, AutosaveStatus, RecoveryCopyOutcome } from './create-autosave'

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

/** A snapshot write that works. */
const WORKS = () => Promise.resolve()

/** A snapshot write that rejects. */
const REJECTS = (error: Error) => Promise.reject(error)

/**
 * An autosave over a store and snapshots that record their calls in `order`. The snapshot write
 * ends as `write` does.
 */
function setUp(
  write: (error: Error) => Promise<void>,
  overrides: Partial<AutosaveConfig> = {},
  order: string[] = [],
) {
  const statuses: AutosaveStatus[] = []
  const onReport = vi.fn()
  const session = createEditorSession(emptyProject())
  const store = new InMemoryProjectStore()
  const save = vi.spyOn(store, 'save').mockImplementation(async () => {
    order.push('save')
    return NOTHING_TO_REPORT
  })
  const snapshots = {
    writeSnapshot: () => {
      order.push('writeSnapshot')
      return write(new Error('the snapshot cannot be written'))
    },
    prune: async () => {
      order.push('prune')
    },
    releaseSpareCopies: async () => {
      order.push('releaseSpareCopies')
    },
    releaseSessionStart: async () => {
      order.push('releaseSessionStart')
    },
  }
  const autosave = createAutosave({
    session,
    store,
    projectId: PROJECT_ID,
    snapshots,
    onReport,
    onStatusChange: (status) => statuses.push(status),
    ...overrides,
  })
  return { session, autosave, save, order, statuses, onReport }
}

/** As `setUp`, with each call of `onRecoveryCopy` in `order` too. */
function setUpListening(write: (error: Error) => Promise<void>) {
  const order: string[] = []
  const onRecoveryCopy = (outcome: RecoveryCopyOutcome) => {
    order.push(outcome)
  }
  return setUp(write, { onRecoveryCopy }, order)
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
    'saves, reports once, and prunes when the snapshot write %s',
    async (_name, fail) => {
      const { session, autosave, order, statuses, onReport } = setUp(fail)
      session.dispatch(addFloor('Ground'))

      await autosave.save()

      expect({ order, statuses }).toEqual({
        order: ['writeSnapshot', 'save', 'prune'],
        statuses: ['pending', 'saved'],
      })
      expect(onReport.mock.calls).toEqual([[NOTHING_TO_REPORT]])
      autosave.dispose()
    },
  )
})

/** What a write does, in order, for each way its snapshot can end. */
const TOLD: [string, (error: Error) => Promise<void>, string[]][] = [
  ['is written', WORKS, ['writeSnapshot', 'written', 'save', 'prune']],
  ['cannot be written', REJECTS, ['writeSnapshot', 'save', 'missing', 'prune']],
]

describe('what createAutosave tells of the recovery copy of a write', () => {
  it.each(TOLD)('when the snapshot %s', async (_name, write, expected) => {
    const { session, autosave, order } = setUpListening(write)
    session.dispatch(addFloor('Ground'))

    await autosave.save()

    expect(order).toEqual(expected)
    autosave.dispose()
  })

  it.each(TOLD)(
    'keeps the outcome when the callback throws and the snapshot %s',
    async (_name, write) => {
      const failure = new Error('the callback failed')
      const onRecoveryCopy = vi.fn(() => {
        throw failure
      })
      const { session, autosave, save, statuses } = setUp(write, { onRecoveryCopy })
      session.dispatch(addFloor('Ground'))

      await autosave.save()

      expect({ saves: save.mock.calls.length, statuses }).toEqual({
        saves: 1,
        statuses: ['pending', 'saved'],
      })
      expect(onRecoveryCopy).toHaveBeenCalledTimes(1)
      expect(vi.mocked(console.error).mock.calls.flat()).toContain(failure)
      autosave.dispose()
    },
  )

  it('tells nothing when the snapshot and the save both fail', async () => {
    const onRecoveryCopy = vi.fn()
    const { session, autosave, save } = setUp(REJECTS, { onRecoveryCopy })
    save.mockRejectedValue(new Error('disk full'))
    session.dispatch(addFloor('Ground'))

    await expect(autosave.save()).rejects.toThrow('disk full')

    expect(onRecoveryCopy).not.toHaveBeenCalled()
    autosave.dispose()
  })

  it('tells nothing once it leaves the snapshots', async () => {
    const onRecoveryCopy = vi.fn()
    const { session, autosave } = setUp(WORKS, { onRecoveryCopy })
    autosave.leaveSnapshots()
    session.dispatch(addFloor('Ground'))

    await autosave.save()

    expect(onRecoveryCopy).not.toHaveBeenCalled()
    autosave.dispose()
  })

  it('tells nothing of a snapshot that fails after it left the snapshots during the write', async () => {
    const onRecoveryCopy = vi.fn()
    const { session, autosave, save, order } = setUp(
      (error) => {
        autosave.leaveSnapshots()
        return Promise.reject(error)
      },
      { onRecoveryCopy },
    )
    session.dispatch(addFloor('Ground'))

    await autosave.save()

    expect(save).toHaveBeenCalledTimes(1)
    expect(order).toEqual(['writeSnapshot', 'save'])
    expect(onRecoveryCopy).not.toHaveBeenCalled()
    autosave.dispose()
  })

  it('tells nothing without snapshots', async () => {
    const onRecoveryCopy = vi.fn()
    const session = createEditorSession(emptyProject())
    const store = new InMemoryProjectStore()
    const autosave = createAutosave({ session, store, projectId: PROJECT_ID, onRecoveryCopy })
    session.dispatch(addFloor('Ground'))

    await autosave.save()

    expect(onRecoveryCopy).not.toHaveBeenCalled()
    autosave.dispose()
  })
})

describe('what a write of createAutosave removes', () => {
  it('removes nothing when the snapshot and the save both fail', async () => {
    const { session, autosave, save, order } = setUp(REJECTS)
    save.mockRejectedValue(new Error('disk full'))
    session.dispatch(addFloor('Ground'))

    await expect(autosave.save()).rejects.toThrow('disk full')

    expect(order).toEqual(['writeSnapshot'])
    autosave.dispose()
  })

  it('never prunes once it leaves the snapshots', async () => {
    const { session, autosave, order } = setUp(WORKS)
    autosave.leaveSnapshots()
    session.dispatch(addFloor('Ground'))

    await autosave.save()

    expect(order).toEqual(['save'])
    autosave.dispose()
  })

  it('frees room and saves again, then removes, when no snapshot fits and the save lacks room', async () => {
    const { session, autosave, save, order } = setUpListening(REJECTS)
    save.mockRejectedValueOnce(new DOMException('the storage is full', 'QuotaExceededError'))
    session.dispatch(addFloor('Ground'))

    await autosave.save()

    expect(order).toEqual(['writeSnapshot', 'releaseSpareCopies', 'save', 'missing', 'prune'])
    autosave.dispose()
  })
})

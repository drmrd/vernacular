import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { addFloor, createEmptyProject } from '../../core'
import { InMemoryProjectStore } from '../../storage'
import { createEditorSession } from '../editor-session/editor-session'
import { createAutosave } from './create-autosave'
import type { Autosave, AutosaveStatus } from './create-autosave'

const PROJECT_ID = 'current'
const NOTHING_TO_REPORT = { faults: [], backedUp: false }
const STORE_IS_FULL = 'the storage is full'

/** A `DOMException` by which a store says that it lacks room. */
function quotaException(message = STORE_IS_FULL): Error {
  return new DOMException(message, 'QuotaExceededError')
}

/** A plain error with the same name. */
function quotaNamedError(): Error {
  const error = new Error(STORE_IS_FULL)
  error.name = 'QuotaExceededError'
  return error
}

interface SetUpOptions {
  /** What each save rejects with, in turn. A save past the end of the list works. */
  readonly failures: Error[]
  /** What `releaseSpareCopies` rejects with, when it is to fail. */
  readonly releaseFailure?: Error
  readonly withoutSnapshots?: boolean
  /** Runs inside the first save, before that save ends. */
  readonly duringFirstSave?: (autosave: Autosave) => void
}

/** Snapshot doubles that record their calls in `order`. */
function recordingSnapshots(order: string[], releaseFailure?: Error) {
  const step = (name: string, end = () => Promise.resolve()) => {
    order.push(name)
    return end()
  }
  return {
    writeSnapshot: () => step('writeSnapshot'),
    prune: () => step('prune'),
    releaseSpareCopies: () =>
      step('releaseSpareCopies', async () => {
        if (releaseFailure !== undefined) throw releaseFailure
      }),
    releaseSessionStart: () => step('releaseSessionStart'),
  }
}

/** An autosave with one edit to write, over a store and snapshots that log their calls. */
function setUp({ failures, releaseFailure, withoutSnapshots, duringFirstSave }: SetUpOptions) {
  const order: string[] = []
  const statuses: AutosaveStatus[] = []
  const onReport = vi.fn()
  const session = createEditorSession(
    createEmptyProject({ name: 'Test', units: 'metric', period: 'modern', appVersion: '0.0.0' }),
  )
  const store = new InMemoryProjectStore()
  const toCome = [...failures]
  let inFirstSave = duringFirstSave
  vi.spyOn(store, 'save').mockImplementation(async () => {
    order.push('save')
    inFirstSave?.(autosave)
    inFirstSave = undefined
    const failure = toCome.shift()
    if (failure !== undefined) throw failure
    return NOTHING_TO_REPORT
  })
  const autosave = createAutosave({
    session,
    store,
    projectId: PROJECT_ID,
    ...(!withoutSnapshots && { snapshots: recordingSnapshots(order, releaseFailure) }),
    onReport,
    onStatusChange: (status) => statuses.push(status),
  })
  session.dispatch(addFloor('Ground'))
  return { autosave, order, statuses, onReport }
}

const LACKS_OF_ROOM: [string, () => Error][] = [
  ['a DOMException', quotaException],
  ['a plain error of that name', quotaNamedError],
]

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe('a save of createAutosave that lacks room', () => {
  it.each(LACKS_OF_ROOM)(
    'frees the spare copies, saves once more, and reads as saved after %s',
    async (_name, lackOfRoom) => {
      const { autosave, order, statuses, onReport } = setUp({ failures: [lackOfRoom()] })

      await autosave.save()

      expect(order).toEqual(['writeSnapshot', 'save', 'releaseSpareCopies', 'save', 'prune'])
      expect(statuses).toEqual(['pending', 'saved'])
      expect(onReport.mock.calls).toEqual([[NOTHING_TO_REPORT]])
      expect(console.error).not.toHaveBeenCalled()
      autosave.dispose()
    },
  )

  it('frees nothing and does not retry after a failure of another kind', async () => {
    const { autosave, order, statuses } = setUp({ failures: [new Error('disk full')] })

    await expect(autosave.save()).rejects.toThrow('disk full')

    expect(order).toEqual(['writeSnapshot', 'save'])
    expect(statuses).toEqual(['pending', 'error'])
    autosave.dispose()
  })

  it('gives the second failure and saves no third time when both saves lack room', async () => {
    const second = quotaException('the storage is still full')
    const { autosave, order, statuses, onReport } = setUp({
      failures: [quotaException(), second],
    })

    await expect(autosave.save()).rejects.toBe(second)

    expect(order).toEqual(['writeSnapshot', 'save', 'releaseSpareCopies', 'save'])
    expect(statuses).toEqual(['pending', 'error'])
    expect(onReport).not.toHaveBeenCalled()
    autosave.dispose()
  })

  it('saves once more when the spare copies cannot be freed, and logs that once', async () => {
    const releaseFailure = new Error('the spare copies cannot be removed')
    const { autosave, order, statuses } = setUp({
      failures: [quotaException()],
      releaseFailure,
    })

    await autosave.save()

    expect(order).toEqual(['writeSnapshot', 'save', 'releaseSpareCopies', 'save', 'prune'])
    expect(statuses).toEqual(['pending', 'saved'])
    expect(console.error).toHaveBeenCalledTimes(1)
    expect(vi.mocked(console.error).mock.calls.flat()).toContain(releaseFailure)
    autosave.dispose()
  })

  it('frees only the session-start copy when it leaves the snapshots', async () => {
    const { autosave, order, statuses } = setUp({ failures: [quotaException()] })
    autosave.leaveSnapshots()

    await autosave.save()

    expect(order).toEqual(['save', 'releaseSessionStart', 'save'])
    expect(statuses).toEqual(['pending', 'saved'])
    autosave.dispose()
  })

  it('frees only the session-start copy when it begins to leave the snapshots during the save', async () => {
    const { autosave, order, statuses } = setUp({
      failures: [quotaException()],
      duringFirstSave: (writing) => writing.leaveSnapshots(),
    })

    await autosave.save()

    expect(order).toEqual(['writeSnapshot', 'save', 'releaseSessionStart', 'save'])
    expect(statuses).toEqual(['pending', 'saved'])
    autosave.dispose()
  })

  it('saves once when it has no snapshots', async () => {
    const { autosave, order } = setUp({ failures: [quotaException()], withoutSnapshots: true })

    await expect(autosave.save()).rejects.toThrow(STORE_IS_FULL)

    expect(order).toEqual(['save'])
    autosave.dispose()
  })
})

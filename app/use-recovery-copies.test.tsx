import { renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { RecoveryCopy } from '../storage'
import { fakeNotifications, runNothing, settleForAWhile } from './app-test-support'
import { portsWithRecoveryCopies } from './failed-open-dialog-test-support'
import {
  useRecoveryCopies,
  type ListedProject,
  type RecoveryCopiesParts,
} from './use-recovery-copies'
import { PROJECT_ID } from '../session/flows/open-failed-test-kit'

/** A promise that settles when the test says so, so that a read of the copies stays open. */
function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void } {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((done) => {
    resolve = done
  })
  return { promise, resolve }
}

/** The stored project `PROJECT_ID` that did not open; each call is a failure of its own. */
function aFailureOfTheProject(): ListedProject {
  return { id: PROJECT_ID, failure: { kind: 'flush-failed' } }
}

describe('useRecoveryCopies', () => {
  it('never shows the copies read for an earlier listed project once another one is listed', async () => {
    const ports = await portsWithRecoveryCopies()
    const stored = await ports.workspace.recoveryCopies(PROJECT_ID)
    expect(stored).toHaveLength(2)
    const earlier = deferred<RecoveryCopy[]>()
    const later = deferred<RecoveryCopy[]>()
    vi.spyOn(ports.workspace, 'recoveryCopies')
      .mockReturnValueOnce(earlier.promise)
      .mockReturnValueOnce(later.promise)
    const parts = (listed: ListedProject): RecoveryCopiesParts => ({
      ports,
      listed,
      runPageFlow: runNothing,
      packs: undefined,
      notifications: fakeNotifications(),
      onTryFailed: vi.fn(),
    })
    const { result, rerender } = renderHook((listed) => useRecoveryCopies(parts(listed)), {
      initialProps: aFailureOfTheProject(),
    })
    await waitFor(() => expect(ports.workspace.recoveryCopies).toHaveBeenCalledTimes(1))
    rerender(aFailureOfTheProject())
    await waitFor(() => expect(ports.workspace.recoveryCopies).toHaveBeenCalledTimes(2))

    earlier.resolve(stored)
    await settleForAWhile()
    expect(result.current.view).toEqual({ state: 'reading' })

    later.resolve(stored.slice(0, 1))
    await waitFor(() =>
      expect(result.current.view).toEqual({ state: 'listed', copies: stored.slice(0, 1) }),
    )
  })
})

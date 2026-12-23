import { act, cleanup, render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactElement } from 'react'
import { afterEach, beforeEach, vi } from 'vitest'
import type { DispatchOutcome } from '../../core'
import { FollowsOwner, type OwnedValue } from './follows-owner-test-support'
import { APPLIED_OUTCOME } from './rejected-outcome-test-support'

/** Every timer of the test is the test's own, so that a pause in typing takes no real time. */
export function installFakeClock(): void {
  beforeEach(() => {
    vi.useFakeTimers()
    // Testing Library drains its timers through a `jest` global, which Vitest does not define.
    vi.stubGlobal('jest', { advanceTimersByTime: (ms: number) => vi.advanceTimersByTime(ms) })
  })
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })
}

export function typingUser() {
  return userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) })
}

export function elapse(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms)
  })
}

/**
 * The owner of one field's value: it stores what the field sends unless `answer` refuses it, and its
 * `liveEdit` ends or gives back an edit as the owner of a live field does.
 */
export function fieldOwner<Value>(
  initial: Value,
  answer: (next: Value) => DispatchOutcome = () => APPLIED_OUTCOME,
) {
  let value = initial
  let beforeEdit = initial
  const listeners = new Set<() => void>()
  const show = (next: Value) => {
    value = next
    listeners.forEach((listener) => listener())
  }
  const subscribe = (listener: () => void) => {
    listeners.add(listener)
    return () => void listeners.delete(listener)
  }
  const send = vi.fn((next: Value) => {
    const outcome = answer(next)
    if (outcome.status !== 'rejected') show(next)
    return outcome
  })
  const liveEdit = {
    commit: vi.fn((): DispatchOutcome => {
      beforeEdit = value
      return APPLIED_OUTCOME
    }),
    cancel: vi.fn(() => show(beforeEdit)),
  }
  /** An undo or another write, which ends the edit and changes the value behind the field. */
  const changeElsewhere = (next: Value) =>
    act(() => {
      beforeEdit = next
      show(next)
    })
  const current = () => value
  return { send, liveEdit, changeElsewhere, subscribe, current }
}

/** Renders a field whose value follows its owner, beside another place for focus to go. */
export function renderOwnedField<Value>(
  owner: OwnedValue<Value>,
  field: (value: Value) => ReactElement,
): void {
  render(
    <>
      <FollowsOwner owner={owner} field={field} />
      <button type="button">Elsewhere</button>
    </>,
  )
}

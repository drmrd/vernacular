import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { waitForOpen, type OpenAttempt } from './open-attempt'

const TOTAL_MILLISECONDS = 1000
const AFTER_BLOCK_MILLISECONDS = 500

describe('waitForOpen', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('tells the user that later edits in the other tab are not saved and to copy or export them first', async () => {
    const attempt: OpenAttempt = { result: new Promise(() => {}), blocked: new Promise(() => {}) }

    const outcome = waitForOpen(attempt, {
      totalMilliseconds: TOTAL_MILLISECONDS,
      afterBlockMilliseconds: AFTER_BLOCK_MILLISECONDS,
    }).then(
      () => new Error('the open resolved'),
      (error: unknown) => error as Error,
    )
    await vi.advanceTimersByTimeAsync(TOTAL_MILLISECONDS + 1)

    const error = await outcome
    expect(error.message).toMatch(/edits made in that tab from now on are not saved/i)
    expect(error.message).toMatch(/copy or export them first/i)
    expect(error.message).toMatch(/close that tab and try again/i)
  })
})

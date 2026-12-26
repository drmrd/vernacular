import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { IndexedDbDirectory } from './indexeddb-directory'
import { OPEN_HELD_UP_MESSAGE, PENDING_OPEN_WAIT_MILLISECONDS } from './open-attempt'

const OPEN_WAIT_MILLISECONDS = 10 * PENDING_OPEN_WAIT_MILLISECONDS

describe('IndexedDbDirectory while its open request is pending', () => {
  const open = vi.fn(() => new EventTarget())

  beforeEach(() => {
    vi.useFakeTimers()
    open.mockClear()
    vi.stubGlobal('indexedDB', { open })
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('gives the call that starts the open its full wait and a call after it the short one', async () => {
    const directory = new IndexedDbDirectory('open-wait-test', {
      openWaitMilliseconds: OPEN_WAIT_MILLISECONDS,
    })
    const rejections: string[] = []
    const call = (name: string) =>
      directory.readFile('a/doc.json').catch((error: Error) => {
        rejections.push(`${name}: ${error.message}`)
      })
    const first = `first call: ${OPEN_HELD_UP_MESSAGE}`

    void call('first call')
    await vi.advanceTimersByTimeAsync(OPEN_WAIT_MILLISECONDS - 1)
    expect(rejections).toEqual([])
    await vi.advanceTimersByTimeAsync(1)
    expect(rejections).toEqual([first])

    void call('later call')
    await vi.advanceTimersByTimeAsync(PENDING_OPEN_WAIT_MILLISECONDS - 1)
    expect(rejections).toEqual([first])
    await vi.advanceTimersByTimeAsync(1)
    expect(rejections).toEqual([first, `later call: ${OPEN_HELD_UP_MESSAGE}`])
    expect(open).toHaveBeenCalledTimes(1)
  })
})

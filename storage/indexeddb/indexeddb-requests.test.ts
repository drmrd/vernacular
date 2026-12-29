import { describe, expect, it } from 'vitest'
import { finish } from './indexeddb-requests'

type Handler = ((event: Event) => void) | null

/** The parts of a transaction that report how it ends, which a test fires by hand. */
class TransactionDouble {
  error: DOMException | null = null
  oncomplete: Handler = null
  onerror: Handler = null
  onabort: Handler = null

  /** A request failed. Its `error` event reaches the transaction before the abort does. */
  failRequest(request: { error: DOMException | null } | null): void {
    this.onerror?.({ type: 'error', target: request } as unknown as Event)
  }

  abort(error: DOMException | null): void {
    this.error = error
    this.onabort?.({ type: 'abort', target: this } as unknown as Event)
  }
}

function finishing() {
  const transaction = new TransactionDouble()
  const finished = finish(transaction as unknown as IDBTransaction)
  return { transaction, finished }
}

function lackOfRoom(): DOMException {
  return new DOMException('the storage is full', 'QuotaExceededError')
}

describe('finish of an IndexedDB transaction', () => {
  it('rejects with the error of the refused request, which the transaction does not yet have', async () => {
    const { transaction, finished } = finishing()
    const refusal = lackOfRoom()

    transaction.failRequest({ error: refusal })
    transaction.abort(refusal)

    await expect(finished).rejects.toBe(refusal)
  })

  it('rejects with the error of a transaction that aborts with no failed request', async () => {
    const { transaction, finished } = finishing()
    const refusal = lackOfRoom()

    transaction.abort(refusal)

    await expect(finished).rejects.toBe(refusal)
  })

  it('rejects with an error of its own when neither the event nor the transaction names one', async () => {
    const { transaction, finished } = finishing()

    transaction.failRequest(null)
    transaction.abort(null)

    await expect(finished).rejects.toThrow(/^IndexedDB write /)
  })
})

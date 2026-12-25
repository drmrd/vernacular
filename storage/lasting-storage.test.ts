import { describe, expect, it } from 'vitest'
import { createLastingStorageRequest } from './lasting-storage'
import { fakeStorage } from './lasting-storage-test-support'

const answers = (value: boolean) => () => Promise.resolve(value)
const rejects = () => Promise.reject<boolean>(new Error('not allowed here'))

describe('the request for lasting storage', () => {
  it('asks the browser nothing until it is called', () => {
    const storage = fakeStorage()

    createLastingStorageRequest(storage.host)

    expect(storage.persisted).not.toHaveBeenCalled()
    expect(storage.persist).not.toHaveBeenCalled()
  })

  it('asks the browser to keep a storage that is not lasting yet', async () => {
    const storage = fakeStorage()

    await createLastingStorageRequest(storage.host)()

    expect(storage.persisted).toHaveBeenCalledTimes(1)
    expect(storage.persist).toHaveBeenCalledTimes(1)
  })

  it('does not ask when the storage is lasting already', async () => {
    const storage = fakeStorage({ persisted: answers(true) })
    const request = createLastingStorageRequest(storage.host)

    await request()
    await request()

    expect(storage.persisted).toHaveBeenCalled()
    expect(storage.persist).not.toHaveBeenCalled()
  })

  it.each([
    ['grants the request', answers(true)],
    ['says no', answers(false)],
    ['rejects the request', rejects],
  ])('resolves and does not ask a second time when the browser %s', async (_how, persist) => {
    const storage = fakeStorage({ persist })
    const request = createLastingStorageRequest(storage.host)

    await expect(request()).resolves.toBeUndefined()
    await expect(request()).resolves.toBeUndefined()

    expect(storage.persist).toHaveBeenCalledTimes(1)
  })

  it('asks once for calls that arrive before the browser has answered', async () => {
    const storage = fakeStorage()
    const request = createLastingStorageRequest(storage.host)

    await Promise.all([request(), request()])

    expect(storage.persist).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['has no navigator', {}],
    ['has no storage manager', { navigator: {} }],
    ['cannot say whether the storage lasts', { navigator: { storage: { persist: rejects } } }],
    ['cannot be asked', { navigator: { storage: { persisted: answers(false) } } }],
    ['rejects the question whether it lasts', fakeStorage({ persisted: rejects }).host],
  ])('resolves on a browser that %s', async (_how, host) => {
    await expect(createLastingStorageRequest(host)()).resolves.toBeUndefined()
  })
})

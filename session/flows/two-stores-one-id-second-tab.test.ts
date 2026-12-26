import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearBrowserNotes } from '../../storage/browser-notes-test-support'
import { openOrThrow, storedName, workspaceRequest } from '../handle/handle-test-kit'
import { UNREACHED_FAILURE } from '../handle/unreachable-store-test-kit'
import {
  DATABASE_NAME,
  FILE_NAME,
  PLAIN_ID,
  TWIN_ID,
  browserWithOneIdTwice,
  cardsOf,
  deleteCard,
  reachedCard,
  storeNamed,
  twoStoreBrowser,
  unreachedCard,
} from './two-stores-test-kit'

beforeEach(() => {
  clearBrowserNotes()
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  clearBrowserNotes()
})

describe('a second tab that starts without the file system', () => {
  it('knows that the first tab has the project of the second name open', async () => {
    const browser = await browserWithOneIdTwice()
    const held = await openOrThrow(await browser.goodStart(), workspaceRequest(TWIN_ID))

    const second = await browser.fallbackStart()
    const deleted = await deleteCard(second, TWIN_ID)

    const card = (await cardsOf(second)).find(({ id }) => id === TWIN_ID)
    expect(card?.stateLines).toEqual(['open-elsewhere'])
    expect(deleted.ok).toBe(false)
    expect(await storedName(browser.inDatabase, PLAIN_ID)).toBe(DATABASE_NAME)
    await held.close()
  })

  it('deletes nothing under the plain id while the first tab has the second name open', async () => {
    const browser = await browserWithOneIdTwice()
    const held = await openOrThrow(await browser.goodStart(), workspaceRequest(TWIN_ID))

    const result = await deleteCard(await browser.fallbackStart(), PLAIN_ID)

    expect(result).toEqual({ ok: false, currentClosed: false, failure: UNREACHED_FAILURE })
    expect(await storedName(browser.inDatabase, PLAIN_ID)).toBe(DATABASE_NAME)
    await held.close()
  })
})

describe('an id that another tab gives both stores while the page is open', () => {
  it('keeps its second name at a later start without the file system', async () => {
    const browser = twoStoreBrowser()
    await storeNamed(browser.onFileSystem, PLAIN_ID, FILE_NAME)
    const first = await browser.goodStart()
    await storeNamed(browser.inDatabase, PLAIN_ID, DATABASE_NAME)
    expect(await cardsOf(first)).toEqual([
      reachedCard(PLAIN_ID, FILE_NAME),
      reachedCard(TWIN_ID, DATABASE_NAME),
    ])

    const fallback = await browser.fallbackStart()

    expect(await cardsOf(fallback)).toEqual([
      unreachedCard(PLAIN_ID, FILE_NAME),
      reachedCard(TWIN_ID, DATABASE_NAME),
    ])
  })
})

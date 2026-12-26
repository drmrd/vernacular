import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearBrowserNotes } from '../../storage/browser-notes-test-support'
import {
  failureOf,
  openOrThrow,
  rename,
  storedName,
  workspaceRequest,
} from '../handle/handle-test-kit'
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

/** Both stores hold the plain id, a good start has read both, and the next start has not yet run. */
async function afterAGoodStart() {
  const browser = await browserWithOneIdTwice()
  await browser.goodStart()
  return browser
}

const BOTH_REACHED = [reachedCard(PLAIN_ID, FILE_NAME), reachedCard(TWIN_ID, DATABASE_NAME)]

describe('a start without the file system, for an id that both stores hold', () => {
  it('shows each project once under the name that it had, and offers no action on the unreached', async () => {
    const browser = await afterAGoodStart()

    const fallback = await browser.fallbackStart()

    expect(await cardsOf(fallback)).toEqual([
      unreachedCard(PLAIN_ID, FILE_NAME),
      reachedCard(TWIN_ID, DATABASE_NAME),
    ])
  })

  it('refuses to delete the plain id, and keeps the project of the database', async () => {
    const browser = await afterAGoodStart()
    const fallback = await browser.fallbackStart()

    const result = await deleteCard(fallback, PLAIN_ID)

    expect(result).toEqual({ ok: false, currentClosed: false, failure: UNREACHED_FAILURE })
    expect(await storedName(browser.inDatabase, PLAIN_ID)).toBe(DATABASE_NAME)
  })

  it('does not open the project of the database at the address of the plain id', async () => {
    const browser = await afterAGoodStart()
    const fallback = await browser.fallbackStart()

    expect(await failureOf(fallback, workspaceRequest(PLAIN_ID))).toEqual(UNREACHED_FAILURE)
  })

  it('gives a second name that had to be counted on the same project', async () => {
    const browser = await browserWithOneIdTwice()
    await storeNamed(browser.onFileSystem, TWIN_ID, 'Barn C')
    await browser.goodStart()

    const fallback = await browser.fallbackStart()

    expect(await cardsOf(fallback)).toEqual([
      unreachedCard(PLAIN_ID, FILE_NAME),
      unreachedCard(TWIN_ID, 'Barn C'),
      reachedCard(`${TWIN_ID}-2`, DATABASE_NAME),
    ])
  })

  it('gives the second name when the plain id was deleted from the file system', async () => {
    const browser = await browserWithOneIdTwice()
    await deleteCard(await browser.goodStart(), PLAIN_ID)

    const fallback = await browser.fallbackStart()

    expect(await cardsOf(fallback)).toEqual([reachedCard(TWIN_ID, DATABASE_NAME)])
  })
})

describe('a third start, on which the file system answers again', () => {
  it('shows both under the same names, with what was saved under the second name', async () => {
    const browser = await afterAGoodStart()
    const handle = await openOrThrow(await browser.fallbackStart(), workspaceRequest(TWIN_ID))
    rename(handle, 'Cottage B, painted')
    await handle.close()

    const third = await browser.goodStart()

    expect(await cardsOf(third)).toEqual([
      reachedCard(PLAIN_ID, FILE_NAME),
      reachedCard(TWIN_ID, 'Cottage B, painted'),
    ])
    expect(await storedName(third.workspace, PLAIN_ID)).toBe(FILE_NAME)
    expect(await storedName(browser.inDatabase, PLAIN_ID)).toBe('Cottage B, painted')
  })

  it('keeps the project of the file system after the second name was deleted', async () => {
    const browser = await afterAGoodStart()

    const result = await deleteCard(await browser.fallbackStart(), TWIN_ID)

    expect(result).toEqual({ ok: true, currentClosed: false, removedAssets: [] })
    expect(await cardsOf(await browser.goodStart())).toEqual([reachedCard(PLAIN_ID, FILE_NAME)])
  })

  it('keeps the names after a start that reached the file system and not the database', async () => {
    const browser = await afterAGoodStart()
    const unlisted = vi.spyOn(browser.database, 'list').mockRejectedValue(new Error('no answer'))
    await browser.goodStart()
    unlisted.mockRestore()

    const fallback = await browser.fallbackStart()

    expect(await cardsOf(fallback)).toEqual([
      unreachedCard(PLAIN_ID, FILE_NAME),
      reachedCard(TWIN_ID, DATABASE_NAME),
    ])
    expect(await cardsOf(await browser.goodStart())).toEqual(BOTH_REACHED)
  })
})

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  clearBrowserNotes,
  garbleNotesBesideTheMark,
  loseNotesBesideTheMark,
  refuseNoteReadsBesideTheMark,
  refuseNoteWritesBesideTheMark,
} from '../../storage/browser-notes-test-support'
import { sampleRecord } from '../../storage/project-index/project-record-test-kit'
import { openOrThrow, storedName, workspaceRequest } from '../handle/handle-test-kit'
import { deleteProject } from './delete-project'
import { EMPTY_LIBRARY } from './delete-project-test-kit'
import {
  DATABASE_NAME,
  FILE_NAME,
  PLAIN_ID,
  browserWithOneIdTwice,
  cardsOf,
  deleteCard,
  storeNamed,
  twoStoreBrowser,
} from './two-stores-test-kit'

beforeEach(() => {
  clearBrowserNotes()
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  clearBrowserNotes()
})

const REFUSED = { ok: false, failure: { kind: 'storage-unavailable' } }
const DELETED = { ok: true }

describe('a start without the file system that cannot read which names are second names', () => {
  it.each([
    ['is missing', loseNotesBesideTheMark],
    ['cannot be read', refuseNoteReadsBesideTheMark],
    ['holds other text', () => garbleNotesBesideTheMark('{ not a note')],
    ['holds null', () => garbleNotesBesideTheMark('null')],
    ['holds a list', () => garbleNotesBesideTheMark('[]')],
    ['holds a name that is no text', () => garbleNotesBesideTheMark('{"another-house":5}')],
  ])('deletes nothing under the plain id when the note %s', async (_, harmTheNote) => {
    const browser = await browserWithOneIdTwice()
    await browser.goodStart()
    harmTheNote()

    const result = await deleteCard(await browser.fallbackStart(), PLAIN_ID)

    expect(result).toMatchObject(REFUSED)
    expect(await storedName(browser.inDatabase, PLAIN_ID)).toBe(DATABASE_NAME)
  })

  it('deletes nothing under the plain id when a newer note was refused', async () => {
    const browser = twoStoreBrowser()
    await storeNamed(browser.onFileSystem, PLAIN_ID, FILE_NAME)
    const first = await browser.goodStart()
    await storeNamed(browser.inDatabase, PLAIN_ID, DATABASE_NAME)
    refuseNoteWritesBesideTheMark()
    await cardsOf(first)

    const result = await deleteCard(await browser.fallbackStart(), PLAIN_ID)

    expect(result).toMatchObject(REFUSED)
    expect(await storedName(browser.inDatabase, PLAIN_ID)).toBe(DATABASE_NAME)
  })

  it('does not delete the plain id when it is the open project of this tab', async () => {
    const browser = await browserWithOneIdTwice()
    await browser.goodStart()
    loseNotesBesideTheMark()
    const fallback = await browser.fallbackStart()
    const open = await openOrThrow(fallback, workspaceRequest(PLAIN_ID))

    const request = { id: PLAIN_ID, libraryHashes: EMPTY_LIBRARY }
    const result = await deleteProject(fallback, open, request)

    expect(result).toMatchObject({ ...REFUSED, currentClosed: false })
    expect(await storedName(browser.inDatabase, PLAIN_ID)).toBe(DATABASE_NAME)
    expect(await open.save()).toMatchObject({ ok: true })
    await open.close()
  })
})

/**
 * A profile of an older build, which noted neither the file system nor second names. Its index
 * names a project that only the file system holds, so projects may be missing from the database.
 */
async function olderProfile() {
  const browser = await browserWithOneIdTwice()
  await storeNamed(browser.onFileSystem, 'on-the-file-system', 'Barn C')
  await storeNamed(browser.inDatabase, 'in-the-database', 'Shed D')
  await browser.index.put(sampleRecord({ id: PLAIN_ID, name: FILE_NAME }))
  await browser.index.put(sampleRecord({ id: 'on-the-file-system', name: 'Barn C' }))
  return browser
}

describe('the first start of an older browser profile, without the file system', () => {
  it('deletes nothing under the one id that both stores can hold', async () => {
    const browser = await olderProfile()

    const result = await deleteCard(await browser.fallbackStart(), PLAIN_ID)

    expect(result).toMatchObject(REFUSED)
    expect(await storedName(browser.inDatabase, PLAIN_ID)).toBe(DATABASE_NAME)
  })

  it('still deletes a project whose id is its own', async () => {
    const browser = await olderProfile()

    const result = await deleteCard(await browser.fallbackStart(), 'in-the-database')

    expect(result).toMatchObject(DELETED)
  })
})

describe('a start without the file system where the id is in the database alone', () => {
  it('deletes it when a start on both stores has noted that no name is a second one', async () => {
    const browser = twoStoreBrowser()
    await storeNamed(browser.inDatabase, PLAIN_ID, DATABASE_NAME)
    await browser.goodStart()

    const result = await deleteCard(await browser.fallbackStart(), PLAIN_ID)

    expect(result).toMatchObject(DELETED)
  })

  it('deletes it on a host whose file system never opened', async () => {
    const browser = twoStoreBrowser()
    await storeNamed(browser.inDatabase, PLAIN_ID, DATABASE_NAME)

    const result = await deleteCard(await browser.fallbackStart(), PLAIN_ID)

    expect(result).toMatchObject(DELETED)
  })
})

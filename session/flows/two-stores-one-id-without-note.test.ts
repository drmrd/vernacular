import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  clearBrowserNotes,
  garbleNotesBesideTheMark,
  loseNotesBesideTheMark,
  refuseNoteReadsBesideTheMark,
} from '../../storage/browser-notes-test-support'
import { sampleRecord } from '../../storage/project-index/project-record-test-kit'
import { storedName } from '../handle/handle-test-kit'
import {
  DATABASE_NAME,
  FILE_NAME,
  PLAIN_ID,
  browserWithOneIdTwice,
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
    ['holds other text', garbleNotesBesideTheMark],
  ])('deletes nothing under the plain id when the note %s', async (_, harmTheNote) => {
    const browser = await browserWithOneIdTwice()
    await browser.goodStart()
    harmTheNote()

    const result = await deleteCard(await browser.fallbackStart(), PLAIN_ID)

    expect(result).toMatchObject(REFUSED)
    expect(await storedName(browser.inDatabase, PLAIN_ID)).toBe(DATABASE_NAME)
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
